import torch
import torch.nn as nn
from torchvision import datasets, transforms, models
from torch.utils.data import DataLoader, Dataset
import torch.optim as optim
import numpy as np
from PIL import Image
import cv2
import os

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# Chuẩn hóa ảnh cho ResNet18
transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225]),
])

# Dataset
class FaceCropDataset(Dataset):
    def __init__(self, root_dir, transform=None, max_images_per_person=50):
        self.root_dir = root_dir
        self.transform = transform
        self.samples = []  # (image_path, label)
        self.class_to_idx = {}
        self.face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")

        # duyệt qua thư mục dataset/
        classes = sorted(entry.name for entry in os.scandir(root_dir) if entry.is_dir())
        self.classes = classes
        self.class_to_idx = {cls_name: idx for idx, cls_name in enumerate(classes)}

        for cls in classes:
            cls_path = os.path.join(root_dir, cls)
            image_files = [f for f in os.listdir(cls_path) if f.lower().endswith((".jpg", ".jpeg", ".png"))]
            
            # Giới hạn số ảnh mỗi người
            image_files = image_files[:max_images_per_person]
            
            for file in image_files:
                self.samples.append((os.path.join(cls_path, file), self.class_to_idx[cls]))

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        img_path, label = self.samples[idx]
        img_bgr = cv2.imread(img_path)
        if img_bgr is None:
            raise ValueError(f"Không đọc được ảnh: {img_path}")

        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
        faces = self.face_cascade.detectMultiScale(gray, scaleFactor=1.2, minNeighbors=5)

        # Nếu không tìm thấy mặt, dùng toàn bộ ảnh
        if len(faces) == 0:
            face_crop = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        else:
            x, y, w, h = max(faces, key=lambda f: f[2]*f[3])  # lấy khuôn mặt lớn nhất
            face_crop = img_bgr[y:y+h, x:x+w]
            face_crop = cv2.cvtColor(face_crop, cv2.COLOR_BGR2RGB)

        img_pil = Image.fromarray(face_crop)

        if self.transform:
            img_pil = self.transform(img_pil)

        return img_pil, label


train_dataset = FaceCropDataset("dataset", transform=transform, max_images_per_person=999)  # Lấy toàn bộ ảnh
train_loader = DataLoader(train_dataset, batch_size=16, shuffle=True)  # Tăng batch size để train nhanh hơn
classes = train_dataset.classes
num_classes = len(classes)

print(f"✅ Dataset loaded: {num_classes} người, {len(train_dataset)} ảnh.")


# Load ResNet18 pretrained
model = models.resnet18(pretrained=True)
for param in model.parameters():
    param.requires_grad = False
model.fc = nn.Linear(model.fc.in_features, num_classes)
model = model.to(device)

criterion = nn.CrossEntropyLoss()
optimizer = optim.Adam(model.fc.parameters(), lr=0.001)

# Train
EPOCHS = 5  # Tăng lên 5 để độ chính xác tốt hơn
for epoch in range(EPOCHS):
    model.train()
    running_loss = 0
    correct = 0
    total = 0
    for imgs, labels in train_loader:
        imgs, labels = imgs.to(device), labels.to(device)
        optimizer.zero_grad()
        outputs = model(imgs)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        running_loss += loss.item()
        _, preds = torch.max(outputs, 1)
        total += labels.size(0)
        correct += (preds == labels).sum().item()
    print(f"Epoch [{epoch+1}/{EPOCHS}] - Loss: {running_loss/len(train_loader):.4f} - Acc: {100*correct/total:.2f}%")

torch.save(model.state_dict(), "resnet18_face.pth")
print("✅ Model saved as resnet18_face.pth")

from torch.nn import functional as F

model.eval()

def extract_feature(img_path):
    img = Image.open(img_path).convert("RGB")
    img_tensor = transform(img).unsqueeze(0).to(device)
    with torch.no_grad():
        features = model.avgpool(model.layer4(model.layer3(model.layer2(model.layer1(model.relu(model.bn1(model.conv1(img_tensor))))))))
        features = torch.flatten(features, 1)
        features = F.normalize(features, p=2, dim=1)  # chuẩn hóa vector
    return features.cpu().numpy()[0]

# Tạo feature trung bình cho mỗi người
known_features = {}
for person in classes:
    person_dir = os.path.join("dataset", person)
    feature_list = []
    for file in os.listdir(person_dir):
        if not file.lower().endswith((".jpg", ".png", ".jpeg")):
            continue
        f = extract_feature(os.path.join(person_dir, file))
        feature_list.append(f)
    known_features[person] = np.mean(feature_list, axis=0)
print("✅ Đã trích xuất feature cho tất cả người trong dataset.")

def recognize(image_path, threshold=0.8):
    feat = extract_feature(image_path)
    min_dist = float("inf")
    identity = "Unknown"

    for name, ref_feat in known_features.items():
        dist = np.linalg.norm(feat - ref_feat)
        if dist < min_dist:
            min_dist = dist
            identity = name

    if min_dist > threshold:
        identity = "Unknown"

    print(f"🧍 {os.path.basename(image_path)} → {identity} (dist={min_dist:.3f})")
    return identity, min_dist

# Test
recognize("test.jpg", threshold=0.8)
