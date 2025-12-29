import torch
import torch.nn.functional as F
from torchvision import models, transforms
from PIL import Image
import numpy as np
import cv2
import os

# ==========================
# ⚙️ Cấu hình
# ==========================
DATASET_DIR = "dataset"       # Thư mục chứa ảnh huấn luyện (subfolder = tên người)
MODEL_PATH = "resnet18_face.pth"
THRESHOLD = 0.65           # Ngưỡng khoảng cách -> Unknown
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ==========================
# 🧠 Chuẩn bị model ResNet18
# ==========================
print("🔹 Đang load model ResNet18...")
model = models.resnet18(pretrained=False)
num_ftrs = model.fc.in_features
classes = os.listdir(DATASET_DIR)
classes = [c for c in classes if os.path.isdir(os.path.join(DATASET_DIR, c))]  # lọc thư mục thật
model.fc = torch.nn.Linear(num_ftrs, len(classes))
model.load_state_dict(torch.load(MODEL_PATH, map_location=DEVICE))
model.eval().to(DEVICE)
print("✅ Đã load model xong.")

# ==========================
# 🪞 Tiền xử lý ảnh
# ==========================
transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225]),
])

# ==========================
# 🧩 Hàm trích xuất feature
# ==========================
def extract_feature(img):
    img_tensor = transform(img).unsqueeze(0).to(DEVICE)
    with torch.no_grad():
        x = model.conv1(img_tensor)
        x = model.bn1(x)
        x = model.relu(x)
        x = model.maxpool(x)
        x = model.layer1(x)
        x = model.layer2(x)
        x = model.layer3(x)
        x = model.layer4(x)
        x = model.avgpool(x)
        x = torch.flatten(x, 1)
        x = F.normalize(x, p=2, dim=1)
    return x.cpu().numpy()[0]

# ==========================
# 📸 Hàm crop khuôn mặt
# ==========================
def crop_face(img_path, face_cascade):
    img_bgr = cv2.imread(img_path)
    if img_bgr is None:
        return None
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.2, minNeighbors=5)
    if len(faces) == 0:
        return Image.fromarray(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB))
    x, y, w, h = max(faces, key=lambda f: f[2]*f[3])
    face_crop = img_bgr[y:y+h, x:x+w]
    return Image.fromarray(cv2.cvtColor(face_crop, cv2.COLOR_BGR2RGB))

# ==========================
# 👥 Load feature người đã biết
# ==========================
print("🔹 Đang trích xuất feature người đã biết...")
face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
known_features = {}

for person in classes:
    person_dir = os.path.join(DATASET_DIR, person)
    feature_list = []

    for file in os.listdir(person_dir):
        if not file.lower().endswith((".jpg", ".png", ".jpeg")):
            continue
        img_path = os.path.join(person_dir, file)
        img = crop_face(img_path, face_cascade)
        if img is None:
            continue
        f = extract_feature(img)
        feature_list.append(f)

    if feature_list:
        known_features[person] = np.mean(feature_list, axis=0)

print("✅ Đã load xong tất cả feature.")

# ==========================
# 🎥 Nhận diện qua webcam
# ==========================
if __name__ == "__main__":
    cap = cv2.VideoCapture(0)
    print("🎦 Bắt đầu nhận diện... (nhấn Q để thoát)")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = face_cascade.detectMultiScale(gray, 1.3, 5)

        for (x, y, w, h) in faces:
            face_img = frame[y:y+h, x:x+w]
            face_pil = Image.fromarray(cv2.cvtColor(face_img, cv2.COLOR_BGR2RGB))
            feat = extract_feature(face_pil)

            # So sánh với feature đã biết
            min_dist = float("inf")
            identity = "Unknown"
            for name, ref_feat in known_features.items():
                dist = np.linalg.norm(feat - ref_feat)
                if dist < min_dist:
                    min_dist = dist
                    identity = name

            # Kiểm tra ngưỡng
            if min_dist > THRESHOLD:
                identity = "Unknown"

            # Vẽ khung và tên
            color = (0, 255, 0) if identity != "Unknown" else (0, 0, 255)
            cv2.rectangle(frame, (x, y), (x+w, y+h), color, 2)
            cv2.putText(frame, f"{identity} ({min_dist:.2f})", (x, y-10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

        cv2.imshow("ResNet18 Face Recognition", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    cap.release()
    cv2.destroyAllWindows()
    print("🛑 Đã dừng nhận diện.")
