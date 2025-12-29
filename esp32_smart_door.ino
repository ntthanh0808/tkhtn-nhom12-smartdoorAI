#include <WiFi.h>
#include <WebServer.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <SPI.h>
#include <MFRC522.h>

// ====== CẤU HÌNH WIFI ======
const char* ssid = "NGUYEN TRUNG THANH";        // Thay đổi tên WiFi
const char* password = "08082004";       // Thay đổi mật khẩu

WebServer server(80);
LiquidCrystal_I2C lcd(0x27, 16, 2);

// ===== RC522 RFID =====
#define RST_PIN 25
#define SS_PIN 5
MFRC522 mfrc522(SS_PIN, RST_PIN);

// ===== THẺ HỢP LỆ =====
byte validCard1[] = {0xFA, 0xCD, 0x54, 0x1B};
byte validCard2[] = {0x16, 0x9B, 0x78, 0x00};

// ===== PIN =====
#define PIR_PIN 17
#define IN1 27
#define IN2 26
#define ENA 14
#define LIMIT_OPEN  4
#define LIMIT_CLOSE 16
#define BUZZER_PIN 15

// ===== STATE =====
enum DoorState {
  CLOSED,
  OPENING,
  OPEN,
  CLOSING
};

DoorState doorState = CLOSED;
unsigned long openTime = 0;
bool faceVerified = false;
unsigned long faceVerifiedTime = 0;

void setup() {
  Serial.begin(115200);

  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Xin chao ban!");
  lcd.setCursor(0, 1);
  lcd.print("Ket noi WiFi...");

  // ===== KHỞI TẠO RC522 =====
  Serial.println("Khoi tao RC522...");
  SPI.begin();
  mfrc522.PCD_Init();
  Serial.println("RC522: OK");

  //===== KẾT NỐI WIFI =====
  Serial.println("Dang ket noi WiFi...");
  WiFi.begin(ssid, password);
  
  int timeout = 0;
  while (WiFi.status() != WL_CONNECTED && timeout < 20) {
    delay(500);
    Serial.print(".");
    timeout++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi OK!");
    Serial.print("IP: ");
    Serial.println(WiFi.localIP());
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi: OK");
    lcd.setCursor(0, 1);
    lcd.print(WiFi.localIP());
    delay(2000);
  } else {
    Serial.println("\nWiFi Loi!");
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("WiFi: Loi!");
  }
  
  // ===== CẤU HÌNH API =====
  server.on("/status", HTTP_GET, []() {
    String json = "{\"status\":\"ok\",\"door\":\"" + String(doorState == OPEN ? "open" : "closed") + "\"}";
    server.send(200, "application/json", json);
  });
  
  // API: Face ID hợp lệ
  server.on("/face_verified", HTTP_GET, []() {
    Serial.println("API: Face ID hop le");
    
    faceVerified = true;
    faceVerifiedTime = millis();
    
    // Buzzer kêu 1 tiếng
    beep(1);
    
    // LCD hiển thị
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("FaceID hop le!");
    lcd.setCursor(0, 1);
    lcd.print("Moi quet the...");
    
    server.send(200, "application/json", "{\"status\":\"success\"}");
  });
  
  // API: Face ID không hợp lệ
  server.on("/face_failed", HTTP_GET, []() {
    Serial.println("API: Face ID khong hop le");
    
    // Buzzer kêu 3 tiếng
    beep(3);
    
    // LCD hiển thị "FaceID khong hop le!" trong 2s
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("FaceID khong");
    lcd.setCursor(0, 1);
    lcd.print("       hop le!");
    delay(2000);
    
    // LCD hiển thị "Moi quet lai..." trong 1s
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Moi quet lai...");
    delay(1000);
    
    // Quay về màn hình chờ
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Xin chao ban!");
    lcd.setCursor(0, 1);
    lcd.print("Moi quet FaceID");
    
    server.send(200, "application/json", "{\"status\":\"success\"}");
  });
  
  server.begin();
  Serial.println("HTTP server started");

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Xin chao ban!");
  lcd.setCursor(0, 1);
  lcd.print("Moi quet FaceID");

  pinMode(PIR_PIN, INPUT);

  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(ENA, OUTPUT);

  pinMode(LIMIT_OPEN, INPUT_PULLUP);
  pinMode(LIMIT_CLOSE, INPUT_PULLUP);
  
  pinMode(BUZZER_PIN, OUTPUT);

  stopMotor();

  // ===== Đóng cửa khi khởi động =====
  closeDoor();
  doorState = CLOSING;
}

void loop() {
  server.handleClient();  // Xử lý HTTP requests
  
  // ===== XỬ LÝ QUÉT THẺ SAU KHI FACE ID HỢP LỆ =====
  if (faceVerified) {
    // Timeout 7 giây
    if (millis() - faceVerifiedTime > 7000) {
      Serial.println("Timeout - Qua 7s khong quet the");
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Timeout!");
      lcd.setCursor(0, 1);
      lcd.print("Quet lai FaceID");
      
      beep(3);
      delay(2000);
      
      faceVerified = false;
      faceVerifiedTime = 0;
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Xin chao ban!");
      lcd.setCursor(0, 1);
      lcd.print("Moi quet FaceID");
      
      return;
    }
    
    // Kiểm tra thẻ RFID
    if (checkCard()) {
      // Thẻ hợp lệ
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("The hop le!");
      
      beep(2);
      Serial.println("The hop le - Mo cua");
      delay(3000);
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Xin chao ban!");
      lcd.setCursor(0, 1);
      lcd.print("Moi quet FaceID");
      
      // Mở cửa
      stopMotor();
      openDoor();
      doorState = OPENING;
      
      // Đợi cửa mở hết
      while (digitalRead(LIMIT_OPEN) == HIGH) {
        delay(10);
      }
      stopMotor();
      doorState = OPEN;
      
      // Giữ cửa mở 3 giây
      delay(3000);
      
      // Đóng cửa
      closeDoor();
      doorState = CLOSING;
      while (digitalRead(LIMIT_CLOSE) == HIGH) {
        delay(10);
      }
      stopMotor();
      doorState = CLOSED;
      
      faceVerified = false;
      faceVerifiedTime = 0;
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Xin chao ban!");
      lcd.setCursor(0, 1);
      lcd.print("Moi quet FaceID");
      
      return;
    }
  }
  
  int pir = digitalRead(PIR_PIN);

  // ===== PIR ưu tiên cao =====
  if (pir == HIGH && doorState != OPENING && doorState != OPEN) {
    stopMotor();
    openDoor();
    doorState = OPENING;
  }

  // ===== Đang mở =====
  if (doorState == OPENING && digitalRead(LIMIT_OPEN) == LOW) {
    stopMotor();
    doorState = OPEN;
    openTime = millis();   // bắt đầu đếm mở
  }

  // ===== CỬA ĐANG MỞ =====
  if (doorState == OPEN) {
    // Nếu còn người → giữ cửa mở
    if (pir == HIGH) {
      openTime = millis(); // reset thời gian
    }

    // Không còn người đủ 3s → đóng
    if (pir == LOW && millis() - openTime >= 3000) {
      closeDoor();
      doorState = CLOSING;

    }
  }

  // ===== ĐANG ĐÓNG =====
  if (doorState == CLOSING) {
    // Đang đóng mà có người → mở lại
    if (pir == HIGH) {
      stopMotor();
      openDoor();
      doorState = OPENING;
    }
    // Đóng tới hành trình
    else if (digitalRead(LIMIT_CLOSE) == LOW) {
      stopMotor();
      doorState = CLOSED;

      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Xin chao ban!");
      lcd.setCursor(0, 1);
      lcd.print("Moi quet FaceID");
    }
  }
}

// ===== Motor =====
void openDoor() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, 200);
}

void closeDoor() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  analogWrite(ENA, 200);
}

void stopMotor() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, 0);
}

// ===== Buzzer =====
void beep(int times) {
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(100);
    digitalWrite(BUZZER_PIN, LOW);
    delay(100);
  }
}

// ===== RFID =====
bool checkCard() {
  if (!mfrc522.PICC_IsNewCardPresent()) {
    return false;
  }
  
  if (!mfrc522.PICC_ReadCardSerial()) {
    return false;
  }
  
  Serial.print("UID: ");
  for (byte i = 0; i < mfrc522.uid.size; i++) {
    Serial.print(mfrc522.uid.uidByte[i] < 0x10 ? " 0" : " ");
    Serial.print(mfrc522.uid.uidByte[i], HEX);
  }
  Serial.println();
  
  bool isValid = false;
  
  if (mfrc522.uid.size == 4) {
    if (memcmp(mfrc522.uid.uidByte, validCard1, 4) == 0 ||
        memcmp(mfrc522.uid.uidByte, validCard2, 4) == 0) {
      isValid = true;
    } else {
      // Thẻ không hợp lệ
      Serial.println("The khong hop le");
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("The khong");
      lcd.setCursor(0, 1);
      lcd.print("      hop le!");
      
      beep(3);
      delay(2000);
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Moi quet lai...");
      delay(1000);
      
      faceVerified = false;
      faceVerifiedTime = 0;
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Xin chao ban!");
      lcd.setCursor(0, 1);
      lcd.print("Moi quet FaceID");
    }
  }
  
  mfrc522.PICC_HaltA();
  return isValid;
}
