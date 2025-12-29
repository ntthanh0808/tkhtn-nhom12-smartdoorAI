import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { useAppData } from "../context/AppDataContext";
import { useEffect, useRef, useState } from "react";
import { DoorStatus } from "../type";
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
} from "expo-camera";
import { createId } from "../utils";
import { BorderRadius, Colors, FontSizes, Spacing } from "../theme";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback } from "react";

const UnlockScreen = () => {
  const { doors, mainDoor, apiHost, addAccessLogEntry } = useAppData();
  const [doorStates, setDoorStates] = useState<Record<string, DoorStatus>>({
    [mainDoor.id]: "Đang khóa",
  });
  const [isScanning, setIsScanning] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [logs, setLogs] = useState<string[]>([]);
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const cameraRef = useRef<CameraView>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(logMessage);
    setLogs((prev) => [...prev.slice(-9), logMessage]); // Giữ 10 logs gần nhất
  };

  useEffect(() => {
    return () => {
      // Cleanup khi component unmount
      if (isRecording && cameraRef.current) {
        cameraRef.current.stopRecording();
      }
    };
  }, [isRecording]);

  // Reset state khi chuyển tab
  useFocusEffect(
    useCallback(() => {
      // Khi vào tab này, reset các state
      return () => {
        // Khi rời khỏi tab, reset state để tránh conflict
        setIsScanning(false);
        setIsRecording(false);
        setCountdown(0);
        setFeedback("");
      };
    }, [])
  );

  const handleOpenDoor = async () => {
    console.log("🔵 Bắt đầu handleOpenDoor");
    console.log("isScanning:", isScanning);
    console.log("permission:", permission);
    console.log("micPermission:", micPermission);

    if (isScanning) {
      console.log("❌ Đang quét rồi, return");
      return;
    }

    if (!permission || !micPermission) {
      console.log("❌ Chưa có permission");
      setFeedback("Đang kiểm tra quyền...");
      return;
    }

    if (!permission.granted) {
      console.log("⚠️ Xin quyền camera");
      const { granted } = await requestPermission();
      if (!granted) {
        console.log("❌ Không cấp quyền camera");
        Alert.alert("Lỗi", "Cần cấp quyền camera để sử dụng tính năng này");
        return;
      }
    }

    if (!micPermission.granted) {
      console.log("⚠️ Xin quyền microphone");
      const { granted } = await requestMicPermission();
      if (!granted) {
        console.log("❌ Không cấp quyền microphone");
        Alert.alert(
          "Lỗi",
          "Cần cấp quyền microphone để quay video nhận diện khuôn mặt"
        );
        return;
      }
    }

    console.log("✅ Bắt đầu chụp ảnh");
    setIsScanning(true);
    setFeedback("Đang chụp ảnh...");
    setDoorStates((prev) => ({ ...prev, [mainDoor.id]: "Đang khóa" }));
    setCountdown(12);

    const images: string[] = [];
    let captureCount = 0;
    const totalCaptures = 20;

    try {
      if (!cameraRef.current) {
        console.log("❌ Camera ref null");
        setFeedback("Camera chưa sẵn sàng");
        setIsScanning(false);
        setCountdown(0);
        return;
      }

      // Bắt đầu countdown
      const countdownTimer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(countdownTimer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // Chụp 20 ảnh liên tục không có delay
      for (let i = 0; i < totalCaptures; i++) {
        try {
          console.log(`📸 Đang chụp ảnh ${i + 1}/${totalCaptures}`);

          const photo = await cameraRef.current.takePictureAsync({
            quality: 0.7,
            base64: true,
          });

          if (photo && photo.base64) {
            images.push(photo.base64);
            captureCount++;
            const sizeKB = (photo.base64.length * 0.75 / 1024).toFixed(2);
            addLog(`✅ Ảnh ${i + 1}: ${sizeKB} KB`);
          }

          // Không có delay, chụp liên tục
          if (i < totalCaptures - 1) {
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        } catch (error) {
          addLog(`❌ Lỗi ảnh ${i + 1}`);
          console.error(`❌ Lỗi khi chụp ảnh ${i + 1}:`, error);
        }
      }

      // Dừng countdown sau khi chụp xong
      clearInterval(countdownTimer);
      setCountdown(0);

      if (images.length === 0) {
        addLog("❌ Không chụp được ảnh nào");
        setFeedback("Không thể chụp ảnh. Vui lòng thử lại");
        setIsScanning(false);
        setCountdown(0);
        return;
      }

      addLog(`✅ Đã chụp ${images.length}/${totalCaptures} ảnh`);

      // Gửi lên server để nhận diện
      setFeedback("Đang nhận diện khuôn mặt...");
      addLog("🚀 Gửi lên server...");

      const recognizeUrl = `${apiHost}/recognize`;
      const formData = new FormData();

      images.forEach((imageBase64, index) => {
        formData.append("images", {
          uri: `data:image/jpeg;base64,${imageBase64}`,
          name: `photo${index + 1}.jpg`,
          type: "image/jpeg",
        } as any);
      });

      console.log(`📤 Sending ${images.length} images to ${recognizeUrl}`);
      addLog(`📤 Gửi ${images.length} ảnh...`);

      const response = await fetch(recognizeUrl, {
        method: "POST",
        body: formData,
      });

      addLog(`📥 Server: ${response.status}`);
      console.log(`📥 Response status: ${response.status}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Recognition error response:", errorText);
        addLog(`❌ Lỗi: ${response.status}`);
        throw new Error(`Recognition API error: ${response.status}`);
      }

      const result = await response.json();
      console.log("✅ Recognition result:", result);

      if (result.status === "success") {
        addLog(`🎉 Nhận diện: ${result.person} (${result.correct}/${result.total})`);

        setFeedback(
          `Đã xác nhận Face ID cho ${result.person}. Nhận diện: ${result.correct}/${result.total} ảnh khớp.`
        );
        setDoorStates((prev) => ({ ...prev, [mainDoor.id]: "Đã mở" }));
        addAccessLogEntry({
          id: createId("log"),
          time: new Date().toISOString(),
          doorName: mainDoor.name,
          faceName: result.person,
          message: `Mở cửa cho ${result.person} tại ${mainDoor.name}`,
        });
        setTimeout(() => {
          setDoorStates((prev) => ({ ...prev, [mainDoor.id]: "Hoàn tất" }));
          setTimeout(() => {
            setDoorStates((prev) => ({
              ...prev,
              [mainDoor.id]: "Đang khóa",
            }));
            setFeedback("");
          }, 2000);
        }, 10000);
      } else {
        addLog("⚠️ Không nhận diện được");
        setFeedback("Không nhận diện được khuôn mặt. Vui lòng thử lại.");
      }
    } catch (error) {
      addLog("❌ Lỗi xử lý");
      console.error("❌ Lỗi khi xử lý video:", error);
      setFeedback(
        "Không thể xử lý video. Vui lòng kiểm tra kết nối và thử lại."
      );
    } finally {
      setIsScanning(false);
      setIsRecording(false);
      setCountdown(0);
    }
  };

  const getStatusColor = (status: DoorStatus) => {
    switch (status) {
      case "Đang khóa":
        return Colors.statusLocked;
      case "Đã mở":
        return Colors.statusOpen;
      case "Hoàn tất":
        return Colors.statusComplete;
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Bảng điều khiển</Text>

        <View style={styles.doorInfo}>
          <View>
            <Text style={styles.doorName}>{mainDoor.name}</Text>
            <Text style={styles.doorLocation}>{mainDoor.location}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: getStatusColor(
                  doorStates[mainDoor.id] || "Đang khóa"
                ),
              },
            ]}
          >
            <Text style={styles.statusText}>
              {doorStates[mainDoor.id] || "Đang khóa"}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.scanButton, isScanning && styles.scanButtonDisabled]}
          onPress={handleOpenDoor}
          disabled={isScanning}
        >
          <Text style={styles.scanButtonText}>
            {isScanning && countdown > 0 ? `🔄 Đang quét... ${countdown}s` : isScanning ? "🔄 Đang xử lý..." : "🔐 Bắt đầu quét"}
          </Text>
        </TouchableOpacity>

        {feedback ? (
          <View style={styles.feedbackBox}>
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Camera</Text>
        {permission && permission.granted && micPermission && micPermission.granted ? (
          <View style={styles.cameraContainer}>
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing="front"
            ></CameraView>
          </View>
        ) : (
          <View style={styles.cameraPlaceholder}>
            <Text style={styles.cameraPlaceholderIcon}>📷</Text>
            <Text style={styles.cameraPlaceholderText}>
              {permission === null || micPermission === null
                ? "Đang kiểm tra quyền..."
                : !permission?.granted
                ? "Cần cấp quyền camera"
                : "Cần cấp quyền microphone để quay video"}
            </Text>
            {permission && !permission.granted && (
              <TouchableOpacity
                onPress={requestPermission}
                style={styles.permissionButton}
              >
                <Text style={styles.permissionButtonText}>
                  Cấp quyền camera
                </Text>
              </TouchableOpacity>
            )}
            {permission?.granted && micPermission && !micPermission.granted && (
              <TouchableOpacity
                onPress={requestMicPermission}
                style={styles.permissionButton}
              >
                <Text style={styles.permissionButtonText}>
                  Cấp quyền microphone
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Hướng dẫn</Text>
        <Text style={styles.instructionText}>
          1. Đảm bảo khuôn mặt đã được đăng ký{"\n\n"}
          2. Nhấn "Bắt đầu quét" để chụp ảnh{"\n\n"}
          3. Giữ khuôn mặt trong khung hình trong 5 giây{"\n\n"}
          4. Hệ thống sẽ chụp 20 ảnh để nhận diện{"\n\n"}
          5. Cửa sẽ mở nếu nhận diện thành công
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b1c2d",
  },
  panel: {
    backgroundColor: "#132f4c",
    margin: 12,
    padding: 16,
    borderRadius: 12,
  },
  panelTitle: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 12,
  },
  doorInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  doorName: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  doorLocation: {
    color: "#b0bec5",
    fontSize: 13,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    color: "#ffffff",
    fontWeight: "600",
  },
  scanButton: {
    backgroundColor: "#1976d2",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 16,
  },
  scanButtonDisabled: {
    backgroundColor: Colors.textMuted,
  },
  scanButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
  feedbackBox: {
    marginTop: 12,
    padding: 10,
    backgroundColor: "#1e88e5",
    borderRadius: 8,
  },
  feedbackText: {
    color: "#ffffff",
    textAlign: "center",
  },
  cameraContainer: {
    height: 400,
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    backgroundColor: Colors.backgroundSecondary,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  faceBorder: {
    width: 250,
    height: 250,
    borderWidth: 3,
    borderColor: Colors.primary,
    borderRadius: BorderRadius.full,
    backgroundColor: "transparent",
  },
  cameraPlaceholder: {
    height: 220,
    backgroundColor: "#0b1c2d",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  cameraPlaceholderIcon: {
    fontSize: 48,
  },
  cameraPlaceholderText: {
    color: "#b0bec5",
    marginTop: 8,
  },
  permissionButton: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  permissionButtonText: {
    fontSize: FontSizes.md,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  instructionText: {
    color: "#cfd8dc",
    lineHeight: 22,
  },
});

export default UnlockScreen;
