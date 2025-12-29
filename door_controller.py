#include <WiFi.h>
#include <WebServer.h>
#include <SPI.h>
#include <MFRC522.h>
#include <LiquidCrystal_I2C.h>

// ====== WIFI ======
const char* ssid = "NGUYEN TRUNG THANH";
const char* password = "08082004";

// ====== WEB SERVER ======
WebServer server(80);

// ====== CHÂN KẾT NỐI ======
#define IN1 27
#define IN2 26
#define ENA 14
#define LIMIT_OPEN 4
#define LIMIT_CLOSE 16
#define PIR 17

// ====== RC522 ======
#define RST_PIN 22
#define SS_PIN 5
MFRC522 mfrc522(SS_PIN, RST_PIN);

// ====== LCD I2C ======
LiquidCrystal_I2C lcd(0x27, 16, 2);

// ====== BUZZER ======
#define BUZZER_PIN 15

// ====== THẺ HỢP LỆ ======
byte validCard1[] = {0xFA, 0xCD, 0x54, 0x1B};
byte validCard2[] = {0x16, 0x9B, 0x78, 0x00};

// ====== TRẠNG THÁI ======
bool doorOpen = false;
bool autoMode = true;
bool faceVerified = false;

void setup() {
  Serial.begin(115200);
  
  // Cấu hình chân
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(ENA, OUTPUT);
  pinMode(LIMIT_OPEN, INPUT_PULLUP);
  pinMode(LIMIT_CLOSE, INPUT_PULLUP);
  pinMode(PIR, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  
  stopMotor();
  
  // =============================
  //   KHỞI TẠO LCD
  // =============================
  Serial.println("Khoi tao LCD...");
  lcd.init();
  lcd.backlight();
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Xin chao ban!");
  lcd.setCursor(0, 1);
  lcd.print("Moi quet FaceID");
  Serial.println("LCD: OK");
  
  // =============================
  //   KHỞI TẠO RC522
  // =============================
  Serial.println("Khoi tao RC522...");
  SPI.begin();
  mfrc522.PCD_Init();
  Serial.println("RC522: OK");
  
  delay(50);
  
  // =============================
  //   KẾT NỐI WIFI
  // =============================
  
  Serial.println("Dang ket noi WiFi...");
  WiFi.begin(ssid, password);
  
  int wifiTimeout = 0;
  while (WiFi.status() != WL_CONNECTED && wifiTimeout < 20) {
    delay(500);
    Serial.print(".");
    wifiTimeout++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi connected!");
    Serial.print("IP: ");
    Serial.println(WiFi.localIP());
    
    delay(300);
  } else {
    Serial.println("\nWiFi connection failed!");
    delay(300);
  }
  
  // =============================
  //   CẤU HÌNH API ENDPOINTS
  // =============================
  
  // API xác thực khuôn mặt thành công
  server.on("/face_verified", HTTP_GET, []() {
    Serial.println("API: Nhan dien khuon mat thanh cong");
    faceVerified = true;
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Face ID");
    lcd.setCursor(0, 1);
    lcd.print("  Hop le!");
    
    beep(1);
    delay(1000);
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Moi quet the...");
    
    server.send(200, "application/json", "{\"status\":\"success\"}");
  });
  
  // API xác thực khuôn mặt thất bại
  server.on("/face_failed", HTTP_GET, []() {
    Serial.println("API: Nhan dien khuon mat that bai");
    faceVerified = false;
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Face ID");
    lcd.setCursor(0, 1);
    lcd.print("Khong hop le!");
    
    beep(3);
    delay(1000);
    
    lcd.clear();
    lcd.setCursor(0, 0);
    lcd.print("Xin chao ban!");
    lcd.setCursor(0, 1);
    lcd.print("Moi quet FaceID");
    
    server.send(200, "application/json", "{\"status\":\"success\"}");
  });
  
  // API mở cửa thủ công
  server.on("/open", HTTP_GET, []() {
    Serial.println("API: Nhan lenh mo cua");
    openDoorAPI();
    server.send(200, "application/json", "{\"status\":\"success\"}");
  });
  
  // API đóng cửa
  server.on("/close", HTTP_GET, []() {
    Serial.println("API: Nhan lenh dong cua");
    closeDoorAPI();
    server.send(200, "application/json", "{\"status\":\"success\"}");
  });
  
  // API kiểm tra trạng thái
  server.on("/status", HTTP_GET, []() {
    String status = doorOpen ? "open" : "closed";
    String mode = autoMode ? "auto" : "manual";
    String json = "{\"status\":\"" + status + "\",\"mode\":\"" + mode + "\"}";
    server.send(200, "application/json", json);
  });
  
  // API chuyển chế độ
  server.on("/mode", HTTP_GET, []() {
    if (server.hasArg("auto")) {
      autoMode = (server.arg("auto") == "true");
      String json = "{\"status\":\"success\",\"mode\":\"" + String(autoMode ? "auto" : "manual") + "\"}";
      server.send(200, "application/json", json);
    } else {
      server.send(400, "application/json", "{\"error\":\"missing parameter\"}");
    }
  });
  
  server.begin();
  Serial.println("HTTP server started");
  
  // =============================
  //   KIỂM TRA TRẠNG THÁI BAN ĐẦU
  // =============================
  Serial.println("Kiem tra trang thai cua ban dau...");
  
  if (digitalRead(LIMIT_CLOSE) == HIGH) {
    Serial.println("Cua chua dong → dang dong ve limit_close");
    closeDoor();
    while (digitalRead(LIMIT_CLOSE) == HIGH) {
      delay(10);
    }
    stopMotor();
    doorOpen = false;
    Serial.println("Cua da dong hoan toan");
  } else {
    doorOpen = false;
    Serial.println("Cua da o trang thai dong san");
  }
  
  // Hiển thị màn hình chờ mặc định
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Xin chao ban!");
  lcd.setCursor(0, 1);
  lcd.print("Moi quet FaceID");
  
  Serial.println("Setup hoan tat!");
  Serial.println("San sang nhan lenh tu web hoac quet the RFID");
}

// ====== BUZZER ======
void beep(int times) {
  for (int i = 0; i < times; i++) {
    digitalWrite(BUZZER_PIN, HIGH);
    delay(100);
    digitalWrite(BUZZER_PIN, LOW);
    delay(100);
  }
}

// ====== RFID ======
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
    }
  }
  
  mfrc522.PICC_HaltA();
  return isValid;
}

// ====== MOTOR ======
void openDoor() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, 210);
}

void closeDoor() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  analogWrite(ENA, 210);
}

void stopMotor() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  analogWrite(ENA, 0);
}

// ====== API MỞ CỬA ======
void openDoorAPI() {
  if (doorOpen) {
    Serial.println("Cua da mo roi");
    return;
  }
  
  Serial.println("Mo cua qua API...");
  openDoor();
  
  while (digitalRead(LIMIT_OPEN) == HIGH) {
    delay(10);
  }
  
  stopMotor();
  doorOpen = true;
  Serial.println("Cua mo xong");
  
  delay(5000);
  closeDoorAPI();
}

// ====== API ĐÓNG CỬA ======
void closeDoorAPI() {
  if (!doorOpen) {
    Serial.println("Cua da dong roi");
    return;
  }
  
  Serial.println("Dong cua qua API...");
  closeDoor();
  
  while (digitalRead(LIMIT_CLOSE) == HIGH) {
    delay(10);
  }
  
  stopMotor();
  doorOpen = false;
  Serial.println("Cua dong xong");
}

// ====== LOOP ======
void loop() {
  server.handleClient();
  
  // =============================
  //   XỬ LÝ QUÉT THẺ SAU KHI FACE ID HỢP LỆ
  // =============================
  static unsigned long faceVerifiedTime = 0;
  
  if (faceVerified) {
    // Lưu thời điểm xác thực Face ID
    if (faceVerifiedTime == 0) {
      faceVerifiedTime = millis();
    }
    
    // Kiểm tra timeout 10 giây
    if (millis() - faceVerifiedTime > 10000) {
      Serial.println("Timeout - Qua 10s khong quet the");
      
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Timeout!");
      
      beep(2);
      delay(2000);
      
      // Reset trạng thái
      faceVerified = false;
      faceVerifiedTime = 0;
      
      // Quay về màn hình chờ
      lcd.clear();
      lcd.setCursor(0, 0);
      lcd.print("Xin chao ban!");
      lcd.setCursor(0, 1);
      lcd.print("Moi quet FaceID");
      
      return;
    }
    
    // Kiểm tra xem có thẻ được quét không
    if (mfrc522.PICC_IsNewCardPresent() && mfrc522.PICC_ReadCardSerial()) {
      // In UID
      Serial.print("UID: ");
      for (byte i = 0; i < mfrc522.uid.size; i++) {
        Serial.print(mfrc522.uid.uidByte[i] < 0x10 ? " 0" : " ");
        Serial.print(mfrc522.uid.uidByte[i], HEX);
      }
      Serial.println();
      
      // Kiểm tra thẻ hợp lệ
      bool isValid = false;
      if (mfrc522.uid.size == 4) {
        if (memcmp(mfrc522.uid.uidByte, validCard1, 4) == 0 ||
            memcmp(mfrc522.uid.uidByte, validCard2, 4) == 0) {
          isValid = true;
        }
      }
      
      mfrc522.PICC_HaltA();
      
      if (isValid) {
        // Thẻ hợp lệ
        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("The hop le!");
        
        beep(2);
        
        Serial.println("The hop le - Mo cua");
        
        // Mở cửa
        openDoor();
        while (digitalRead(LIMIT_OPEN) == HIGH) {
          delay(10);
        }
        stopMotor();
        doorOpen = true;
               
        delay(4000);
        
        // Đóng cửa
        closeDoor();
        while (digitalRead(LIMIT_CLOSE) == HIGH) {
          delay(10);
        }
        stopMotor();
        doorOpen = false;
        
        // Reset trạng thái
        faceVerified = false;
        faceVerifiedTime = 0;
        
        // Quay về màn hình chờ
        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("Xin chao ban!");
        lcd.setCursor(0, 1);
        lcd.print("Moi quet FaceID");
      } else {
        // Thẻ không hợp lệ
        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("The khong hop le!");
        
        beep(3);
        
        Serial.println("The khong hop le");
        
        delay(2000);
        
        // Reset trạng thái và quay về quét Face ID
        faceVerified = false;
        faceVerifiedTime = 0;
        
        lcd.clear();
        lcd.setCursor(0, 0);
        lcd.print("Xin chao ban!");
        lcd.setCursor(0, 1);
        lcd.print("Moi quet FaceID");
      }
    }
  }
  
  // Nếu ở chế độ AUTO → dùng PIR
  if (autoMode && !faceVerified) {
    if (digitalRead(PIR) == HIGH && !doorOpen) {
      Serial.println("PIR: Mo cua...");
      openDoor();
      
      while (digitalRead(LIMIT_OPEN) == HIGH) {
        delay(10);
      }
      stopMotor();
      doorOpen = true;
      Serial.println("Cua mo xong");
      
      unsigned long noMotionStart = millis();
      while (true) {
        server.handleClient();
        
        if (digitalRead(PIR) == HIGH) {
          noMotionStart = millis();
        }
        
        if (millis() - noMotionStart >= 3000) break;
        delay(50);
      }
      
      Serial.println("Dong cua...");
      closeDoor();

      // Vòng chờ tới khi gặp limit_close
      while (digitalRead(LIMIT_CLOSE) == HIGH) {
        server.handleClient();

        // Nếu phát hiện có người khi đang đóng -> mở lại, chờ tới khi không còn người rồi thử đóng lại
        if (digitalRead(PIR) == HIGH) {
          Serial.println("Phat hien nguoi khi dang dong -> Mo lai");
          stopMotor();
          delay(200);

          // Mở lại hoàn toàn
          openDoor();
          while (digitalRead(LIMIT_OPEN) == HIGH) {
            server.handleClient();
            delay(10);
          }
          stopMotor();
          doorOpen = true;
          Serial.println("Da mo lai, quay ve chu ky cho dong lai");

          // Chờ tới khi không còn chuyển động liên tiếp trong 3s trước khi đóng lại
          unsigned long noMotionStart = millis();
          while (true) {
            server.handleClient();
            if (digitalRead(PIR) == HIGH) {
              noMotionStart = millis(); // reset nếu vẫn còn chuyển động
            }
            if (millis() - noMotionStart >= 3000) break;
            delay(50);
          }

          // Thử đóng lại
          Serial.println("Thu dong lai sau khi mo lai");
          closeDoor();
          // continue vòng while để kiểm tra limit_close hoặc lại phát hiện PIR
        }

        delay(10);
      }

      stopMotor();
      doorOpen = false;
      Serial.println("Cua dong xong");
    }
  }
  
  delay(50);
}