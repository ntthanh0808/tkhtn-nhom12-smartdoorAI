from uvicorn import run as app_run
from fastapi import FastAPI, HTTPException, status, Request, File, UploadFile, Form
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
import shutil
import os
from dotenv import load_dotenv

# Load biến môi trường từ file .env
load_dotenv()

import numpy as np
import torch
from PIL import Image
import cv2
import os
from torchvision import models, transforms
import torch.nn.functional as F

from predict import crop_face,extract_feature

from train_def import train

# app = FastAPI()
origins = ["*"]

def crop_api_face(cv_img, face_cascade):
    """
    Crop khuôn mặt lớn nhất trong ảnh (OpenCV BGR format).
    Trả về khuôn mặt đã crop (numpy BGR) hoặc None nếu không có mặt.
    """

    if cv_img is None:
        return None

    # Chuyển sang grayscale để detect
    gray = cv2.cvtColor(cv_img, cv2.COLOR_BGR2GRAY)

    # Detect face
    faces = face_cascade.detectMultiScale(
        gray,
        scaleFactor=1.2,
        minNeighbors=5,
        minSize=(60, 60)
    )

    # Không tìm thấy mặt → None
    if len(faces) == 0:
        return None

    # Chọn mặt lớn nhất
    x, y, w, h = max(faces, key=lambda f: f[2] * f[3])

    # Crop mặt
    face = cv_img[y:y+h, x:x+w]

    return face


model = None
known_features = None
classes = None
face_cascade = None
transform = None
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

DATASET_DIR = "dataset"
MODEL_PATH = "resnet18_face.pth"
THRESHOLD = 0.65

def load_model_and_features():
    global model, known_features, classes, face_cascade, transform

    print("🔹 Loading model + features...")

    face_cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )

    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(
            mean=[0.485, 0.456, 0.406],
            std=[0.229, 0.224, 0.225]
        ),
    ])

    # Load classes
    classes = [
        c for c in os.listdir(DATASET_DIR)
        if os.path.isdir(os.path.join(DATASET_DIR, c))
    ]

    # Load model
    model = models.resnet18(pretrained=False)
    num_ftrs = model.fc.in_features
    model.fc = torch.nn.Linear(num_ftrs, len(classes))
    
    # Thử load model, nếu lỗi thì train lại
    try:
        model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
        print("✅ Đã load model từ file")
    except Exception as e:
        print(f"⚠️ Không load được model cũ: {e}")
        print("🔹 Đang train model mới...")
        import asyncio
        asyncio.run(train())
        model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
        print("✅ Đã train và load model mới")
    
    model.eval().to(DEVICE)

    # Load known features
    known_features = {}
    print("🔹 Extracting features...")

    for person in classes:
        person_dir = os.path.join(DATASET_DIR, person)
        feature_list = []

        # Lấy toàn bộ ảnh
        files = [f for f in os.listdir(person_dir) if f.lower().endswith((".jpg", ".png", ".jpeg"))]

        for file in files:
            img_path = os.path.join(person_dir, file)
            img = crop_face(img_path, face_cascade)
            if img:
                f = extract_feature(img)
                feature_list.append(f)

        if feature_list:
            known_features[person] = np.mean(feature_list, axis=0)

    print("✅ Model loaded hoàn tất!")

def reload_classes_and_features():
    global classes, known_features

    print("🔄 Reloading classes + features...")

    # Load classes again
    classes = [
        c for c in os.listdir(DATASET_DIR)
        if os.path.isdir(os.path.join(DATASET_DIR, c))
    ]

    # Rebuild feature dictionary
    known_features = {}

    for person in classes:
        person_dir = os.path.join(DATASET_DIR, person)
        feature_list = []

        # Lấy toàn bộ ảnh
        files = [f for f in os.listdir(person_dir) if f.lower().endswith((".jpg", ".png", ".jpeg"))]

        for file in files:
            img_path = os.path.join(person_dir, file)
            img = crop_face(img_path, face_cascade)
            if img is not None:
                f = extract_feature(img)
                feature_list.append(f)

        if feature_list:
            known_features[person] = np.mean(feature_list, axis=0)

    print("✅ Reload complete.")


async def lifespan(app: FastAPI):
    load_model_and_features()

    yield  # --- server chạy tại đây ---

    print("🔻 Server shutting down...")


app = FastAPI(lifespan=lifespan)


app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def test_api():
    return "test thanh cong"

@app.post("/upload_face")
async def upload_multiple(images: list[UploadFile] = File(...),
                          name: str = Form(...),
                          role: str = Form("Nhân viên"),
                          note: str = Form("")):
    save_dir = f"dataset/{name}"
    os.makedirs(save_dir, exist_ok=True)  # Tạo thư mục nếu chưa có

    saved_files = []

    # Lưu toàn bộ ảnh
    for img in images:
        filepath = os.path.join(save_dir, img.filename)  # Tạo đường dẫn file
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(img.file, buffer)
        saved_files.append(img.filename)

    # Ghi vào database
    from sql.insert_face import insert_face_data
    try:
        insert_face_data(name, role=role, note=note)
        print(f"✅ Đã ghi {name} vào database")
    except Exception as e:
        print(f"⚠️ Lỗi ghi database (có thể đã tồn tại): {e}")
    
    # Train lại model với dữ liệu mới
    print(f"🔹 Đang train lại model với {name}...")
    await train()
    
    # Load lại model và features
    print(f"🔹 Đang load lại model và features...")
    load_model_and_features()
    
    print(f"✅ Đã thêm {name} vào hệ thống với {len(saved_files)} ảnh")

    return {"status": "success", "files": saved_files, "message": f"Đã thêm {name} với {len(saved_files)} ảnh và train xong!"}

from sql.insert_time import insert_time_data

@app.post("/recognize")
async def recognize(images: list[UploadFile] = File(...)):
    vote_counter = {}   # Đếm số lần mỗi tên xuất hiện
    total = len(images)

    for img_file in images:
        # Đọc ảnh upload → OpenCV (numpy)
        img_bytes = await img_file.read()
        nparr = np.frombuffer(img_bytes, np.uint8)
        cv_img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        # ---- 1️⃣ CROP FACE ----
        face = crop_api_face(cv_img, face_cascade)

        if face is None:
            print("❌ Không tìm thấy face, bỏ qua ảnh này")
            continue

        # Convert về PIL nếu extract_feature dùng PIL
        if isinstance(face, np.ndarray):
            face = Image.fromarray(cv2.cvtColor(face, cv2.COLOR_BGR2RGB))

        # ---- 2️⃣ Extract feature ----
        feat = extract_feature(face)

        best_person = "Unknown"
        best_dist = 9999

        # ---- 3️⃣ So sánh với known_features ----
        for person, f in known_features.items():
            dist = np.linalg.norm(feat - f)
            if dist < best_dist:
                best_dist = dist
                best_person = person

        if best_dist > THRESHOLD:
            best_person = "Unknown"

        # ---- 4️⃣ Tăng đếm tên ----
        if best_person not in vote_counter:
            vote_counter[best_person] = 0

        vote_counter[best_person] += 1

        # ---- 5️⃣ Nếu tên nào đạt 10 lần → trả về ngay ----
        if vote_counter[best_person] >= 10 and best_person != "Unknown":
            insert_time_data(best_person)
            
            # Gửi thông báo đến ESP32
            try:
                import requests
                ESP32_IP = os.getenv("ESP32_IP", "192.168.1.102")  # Đọc từ biến môi trường hoặc dùng mặc định
                requests.get(f"http://{ESP32_IP}/face_verified", timeout=2)
                print(f"✅ Đã gửi thông báo đến ESP32: {best_person}")
            except Exception as e:
                print(f"⚠️ Không kết nối được ESP32: {e}")
            
            return {
                "status": "success",
                "person": best_person,
                "correct": vote_counter[best_person],
                "total": total
            }

    # Nếu xử lý xong nhưng không ai đạt 5 phiếu
    # Gửi thông báo thất bại đến ESP32
    try:
        import requests
        ESP32_IP = os.getenv("ESP32_IP", "192.168.1.102")
        requests.get(f"http://{ESP32_IP}/face_failed", timeout=2)
        print("✅ Đã gửi thông báo thất bại đến ESP32")
    except Exception as e:
        print(f"⚠️ Không kết nối được ESP32: {e}")
    
    return {
        "status": "fail",
        "person": "Unknown",
        "votes": vote_counter,
        "total": total
    }


@app.get("/faces")
async def get_all_faces():
    from sql.get_all_faces import get_all_faces as get_all_faces_handler
    return get_all_faces_handler()

@app.put("/faces")
async def update_face(request: Request):
    from sql.update_face import insert_face_data as update_face_handler
    from sql.get_name import get_name as get_name_handler
    data = await request.json()
    old_name = get_name_handler(data.get("id"))
    
    # Cập nhật database
    update_face_handler(
        data.get("id"),
        data.get("name"),
        data.get("role"),
        data.get("note")
    )

    # Đổi tên thư mục dataset nếu tên thay đổi và thư mục tồn tại
    if old_name and old_name != data.get("name"):
        old_dir = f"dataset/{old_name}"
        new_dir = f"dataset/{data.get('name')}"
        
        if os.path.exists(old_dir):
            try:
                os.rename(old_dir, new_dir)
                print(f"✅ Đã đổi tên thư mục: {old_dir} → {new_dir}")
            except Exception as e:
                print(f"⚠️ Không thể đổi tên thư mục: {e}")
        else:
            print(f"⚠️ Thư mục không tồn tại: {old_dir}")

    reload_classes_and_features()
    return {"status": "success", "message": "Face data updated."}

@app.delete("/faces/{face_id}")
async def delete_face(face_id: str):
    from sql.delete_face import delete_face_data
    from sql.get_name import get_name as get_name_handler
    import shutil
    
    # Lấy tên để xóa thư mục dataset
    name = get_name_handler(face_id)
    
    # Xóa khỏi database
    success = delete_face_data(face_id)
    
    if not success:
        return {"status": "error", "message": "Không tìm thấy khuôn mặt"}
    
    # Xóa thư mục dataset nếu tồn tại
    if name:
        dataset_dir = f"dataset/{name}"
        if os.path.exists(dataset_dir):
            try:
                shutil.rmtree(dataset_dir)
                print(f"✅ Đã xóa thư mục: {dataset_dir}")
            except Exception as e:
                print(f"⚠️ Không thể xóa thư mục: {e}")
    
    # Train lại model
    print("🔹 Đang train lại model sau khi xóa...")
    await train()
    
    # Load lại model và features
    load_model_and_features()
    
    return {"status": "success", "message": f"Đã xóa {name}"}

@app.get("/history")
async def get_history():
    from sql.get_time import get_time_data as get_history_handler
    return get_history_handler()


if __name__ == "__main__":
    app_run(app, host="0.0.0.0", port=8000)