import cv2
import requests
import time
import io
from PIL import Image

# Cấu hình
API_URL = "http://localhost:8000/recognize"
CAPTURE_COUNT = 5  # Số ảnh gửi mỗi lần nhận diện

def capture_and_recognize():
    cap = cv2.VideoCapture(0)
    
    if not cap.isOpened():
        print("❌ Không thể mở webcam!")
        return
    
    print("📷 Webcam đã sẵn sàng. Nhấn SPACE để chụp và nhận diện, Q để thoát.")
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        
        # Hiển thị preview
        cv2.imshow('Webcam - Nhấn SPACE để nhận diện', frame)
        
        key = cv2.waitKey(1) & 0xFF
        
        # Nhấn SPACE để chụp và nhận diện
        if key == ord(' '):
            print(f"\n📸 Đang chụp {CAPTURE_COUNT} ảnh...")
            
            images = []
            for i in range(CAPTURE_COUNT):
                ret, frame = cap.read()
                if ret:
                    # Chuyển frame sang JPEG
                    _, buffer = cv2.imencode('.jpg', frame)
                    images.append(('images', ('capture.jpg', buffer.tobytes(), 'image/jpeg')))
                    print(f"  ✓ Đã chụp ảnh {i+1}/{CAPTURE_COUNT}")
                    time.sleep(0.2)  # Delay nhỏ giữa các ảnh
            
            # Gửi đến API
            print("🔄 Đang gửi đến server...")
            try:
                response = requests.post(API_URL, files=images)
                result = response.json()
                
                if result.get("status") == "success":
                    person = result.get("person")
                    correct = result.get("correct")
                    total = result.get("total")
                    print(f"✅ Nhận diện: {person} ({correct}/{total} ảnh)")
                else:
                    print(f"❌ Không nhận diện được: {result}")
                    
            except Exception as e:
                print(f"❌ Lỗi kết nối: {e}")
        
        # Nhấn Q để thoát
        elif key == ord('q'):
            break
    
    cap.release()
    cv2.destroyAllWindows()
    print("🛑 Đã đóng webcam.")

if __name__ == "__main__":
    capture_and_recognize()
