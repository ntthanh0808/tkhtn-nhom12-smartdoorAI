import cv2
import os
import time

# Tạo thư mục lưu ảnh nếu chưa có
# Thay đổi tên người ở đây
person_name = input("Nhập tên người cần chụp: ")
output_dir = f"dataset/{person_name}"
os.makedirs(output_dir, exist_ok=True)

# Mở webcam (0 là camera mặc định)
cap = cv2.VideoCapture(0)

if not cap.isOpened():
    print("Không thể mở webcam!")
    exit()

frame_count = 0
max_frames = 20   # Giới hạn số ảnh chụp (20 ảnh trong 5 giây)
delay_ms = 250    # Delay giữa các lần chụp (ms) - 5000ms / 20 = 250ms

print(f"Bắt đầu chụp tối đa {max_frames} ảnh...")
print("Nhấn 'q' để dừng sớm")

while frame_count < max_frames:
    ret, frame = cap.read()
    if not ret:
        print("Không đọc được khung hình!")
        break

    # Lưu khung hình
    filename = os.path.join(output_dir, f"frame_{frame_count:04d}.jpg")
    cv2.imwrite(filename, frame)
    print(f"Đã lưu {filename} ({frame_count + 1}/{max_frames})")
    frame_count += 1

    # Hiển thị khung hình
    cv2.imshow(f'Webcam - {frame_count}/{max_frames}', frame)

    # Nhấn 'q' để thoát sớm
    if cv2.waitKey(delay_ms) & 0xFF == ord('q'):
        print("Thoát sớm theo yêu cầu.")
        break

print(f"Hoàn thành! Đã chụp {frame_count} ảnh.")

cap.release()
cv2.destroyAllWindows()
