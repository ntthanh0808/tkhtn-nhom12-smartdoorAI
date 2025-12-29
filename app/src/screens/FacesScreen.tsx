import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import { BorderRadius, Colors, FontSizes, Spacing } from "../theme";
import { useAppData } from "../context/AppDataContext";
import { useEffect, useRef, useState, useCallback } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";
import { FaceProfile } from "../type";
import { createId, getInitials, toTimeLabel } from "../utils";
import { useFocusEffect } from "@react-navigation/native";

const FacesScreen = () => {
  const { faces, setFaces, refreshFaces, apiHost } = useAppData();
  const [newFaceName, setNewFaceName] = useState("");
  const [newFaceRole, setNewFaceRole] = useState("Nhân viên");
  const [newFaceNote, setNewFaceNote] = useState("");
  const [editingFaceId, setEditingFaceId] = useState<string | null>(null);
  const [editFaceName, setEditFaceName] = useState("");
  const [editFaceRole, setEditFaceRole] = useState("Nhân viên");
  const [editFaceNote, setEditFaceNote] = useState("");

  const [isCapturing, setIsCapturing] = useState(false);
  const [captureCountdown, setCaptureCountdown] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const captureIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!editingFaceId) {
      setEditFaceName("");
      setEditFaceRole("Nhân viên");
      setEditFaceNote("");
      return;
    }

    const currentFace = faces.find((face) => face.id === editingFaceId);
    if (currentFace) {
      setEditFaceName(currentFace.name);
      setEditFaceRole(currentFace.role || "Nhân viên");
      setEditFaceNote(currentFace.note || "");
    }
  }, [editingFaceId, faces]);

  // Reset state khi chuyển tab
  useFocusEffect(
    useCallback(() => {
      return () => {
        // Khi rời khỏi tab, dừng camera và reset state
        if (captureIntervalRef.current) {
          clearInterval(captureIntervalRef.current);
        }
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
        }
        setIsCapturing(false);
        setIsProcessing(false);
        setCaptureCountdown(0);
      };
    }, [])
  );

  const handleSelectFaceToEdit = (faceId: string) => {
    setEditingFaceId(faceId);
  };

  const handleCancelEdit = () => {
    setEditingFaceId(null);
    setEditFaceName("");
    setEditFaceRole("Nhân viên");
    setEditFaceNote("");
  };

  const handleUpdateFace = async () => {
    if (!editingFaceId) {
      Alert.alert("Lỗi", "Vui lòng chọn khuôn mặt cần chỉnh sửa.");
      return;
    }
    if (!editFaceName.trim()) {
      Alert.alert("Lỗi", "Tên khuôn mặt không được bỏ trống.");
      return;
    }

    try {
      const updateUrl = `${apiHost}/faces`;
      const response = await fetch(updateUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: editingFaceId,
          name: editFaceName.trim(),
          role: editFaceRole,
          note: editFaceNote.trim(),
        }),
      });
      if (!response.ok) {
        throw new Error(`Faces update API error: ${response.status}`);
      }
      await refreshFaces();
      setEditingFaceId(null);
      Alert.alert("Thành công", "Đã cập nhật khuôn mặt thành công.");
    } catch (error) {
      console.error("Lỗi khi cập nhật khuôn mặt:", error);
      Alert.alert("Lỗi", "Không thể cập nhật khuôn mặt. Vui lòng thử lại.");
    }
  };

  const handleDeleteFace = async (faceId: string, faceName: string) => {
    Alert.alert(
      "Xác nhận xóa",
      `Bạn có chắc muốn xóa "${faceName}"?\n\nThao tác này sẽ xóa:\n- Dữ liệu trong database\n- Thư mục ảnh trong dataset\n- Train lại model (mất vài phút)`,
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Xóa",
          style: "destructive",
          onPress: async () => {
            try {
              const deleteUrl = `${apiHost}/faces/${faceId}`;
              const response = await fetch(deleteUrl, {
                method: "DELETE",
              });

              if (!response.ok) {
                throw new Error(`Delete API error: ${response.status}`);
              }

              setFaces((prev) => prev.filter((f) => f.id !== faceId));
              Alert.alert("Thành công", `Đã xóa "${faceName}" thành công.`);
            } catch (error) {
              console.error("Lỗi khi xóa khuôn mặt:", error);
              Alert.alert("Lỗi", "Không thể xóa khuôn mặt. Vui lòng thử lại.");
            }
          },
        },
      ]
    );
  };

  const startCameraCapture = async () => {
    if (!newFaceName.trim()) {
      Alert.alert("Lỗi", "Tên khuôn mặt không được bỏ trống");
      return;
    }

    if (!permission) {
      Alert.alert("Lỗi", "Không thể truy cập camera.");
      return;
    }

    if (!permission.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert("Lỗi", "Cần cấp quyền camera để sử dụng tính năng này.");
        return;
      }
    }

    // Mở camera modal
    setIsCapturing(true);
    setCaptureCountdown(3);

    // Đợi camera khởi tạo và đếm ngược 3 giây
    await new Promise(resolve => setTimeout(resolve, 1000));
    setCaptureCountdown(2);
    await new Promise(resolve => setTimeout(resolve, 1000));
    setCaptureCountdown(1);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Bắt đầu chụp ảnh
    setCaptureCountdown(12); // Đếm ngược 10 giây
    setIsProcessing(true);

    const images: string[] = [];
    const totalCaptures = 20;

    try {
      // Bắt đầu countdown theo giây
      const countdownTimer = setInterval(() => {
        setCaptureCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(countdownTimer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // Chụp 20 ảnh, mỗi 0.5 giây 1 ảnh (tổng 10 giây)
      for (let i = 0; i < totalCaptures; i++) {
        if (!cameraRef.current) break;

        try {
          console.log(`📸 Đang chụp ảnh ${i + 1}/${totalCaptures}`);

          const photo = await cameraRef.current.takePictureAsync({
            quality: 0.7,
            base64: true,
          });

          if (photo && photo.base64) {
            images.push(photo.base64);
          }

          // Đợi 0.5 giây trước khi chụp ảnh tiếp theo (20 ảnh trong 10 giây)
          if (i < totalCaptures - 1) {
            await new Promise(resolve => setTimeout(resolve, 0));
          }
        } catch (error) {
          console.error(`❌ Lỗi khi chụp ảnh ${i + 1}:`, error);
        }
      }

      // Dừng countdown sau khi chụp xong
      clearInterval(countdownTimer);
      setCaptureCountdown(0);

      setIsCapturing(false);
      setCaptureCountdown(0);

      // Upload và lưu khuôn mặt
      try {
        const uploadFormData = new FormData();
        uploadFormData.append("name", newFaceName.trim());
        uploadFormData.append("role", newFaceRole);
        uploadFormData.append("note", newFaceNote.trim() || "");

        images.forEach((base64Image, index) => {
          const blob = {
            uri: `data:image/jpeg;base64,${base64Image}`,
            type: "image/jpeg",
            name: `face${index + 1}.jpg`,
          } as any;
          uploadFormData.append("images", blob);
        });

        console.log(`📤 Uploading ${images.length} images for ${newFaceName.trim()}`);

        const uploadUrl = `${apiHost}/upload_face`;
        const uploadResponse = await fetch(uploadUrl, {
          method: "POST",
          body: uploadFormData,
        });

        if (!uploadResponse.ok) {
          const errorText = await uploadResponse.text();
          console.error("Upload error response:", errorText);
          throw new Error(`Upload API error: ${uploadResponse.status}`);
        }

        const uploadResult = await uploadResponse.json();
        console.log("✅ Upload successful:", uploadResult);

        const newFace: FaceProfile = {
          id: createId("face"),
          name: newFaceName.trim(),
          role: newFaceRole,
          note: newFaceNote.trim() || undefined,
          createdAt: new Date().toISOString(),
        };

        setFaces((prev) => [newFace, ...prev]);
        setNewFaceName("");
        setNewFaceRole("Nhân viên");
        setNewFaceNote("");
        Alert.alert("Thành công", `Đã thêm khuôn mặt mới: ${newFace.name}`);
      } catch (error) {
        console.error("Lỗi khi thêm khuôn mặt:", error);
        Alert.alert(
          "Lỗi",
          "Không thể thêm khuôn mặt. Vui lòng kiểm tra kết nối và thử lại."
        );
      } finally {
        setIsProcessing(false);
      }
    } catch (error) {
      console.error("Lỗi khi chụp ảnh:", error);
      setIsCapturing(false);
      setCaptureCountdown(0);
      setIsProcessing(false);
      Alert.alert("Lỗi", "Không thể chụp ảnh. Vui lòng thử lại.");
    }
  };

  const handleCancelCapture = () => {
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    setIsCapturing(false);
    setCaptureCountdown(0);
    setIsProcessing(false);
  };

  const renderFaceItem = ({ item }: { item: FaceProfile }) => (
    <View style={styles.faceItem}>
      <View style={styles.faceAvatar}>
        <Text style={styles.faceInitials}>{getInitials(item.name)}</Text>
      </View>

      <View style={styles.faceInfo}>
        <Text style={styles.faceName}>{item.name}</Text>
        <Text style={styles.faceRole}>{item.role}</Text>
        {item.note && <Text style={styles.faceNote}>Ghi chú: {item.note}</Text>}
        <Text style={styles.faceTimestamp}>{toTimeLabel(item.createdAt)}</Text>
      </View>

      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[
            styles.editButton,
            editingFaceId === item.id && styles.editButtonActive,
          ]}
          onPress={() => handleSelectFaceToEdit(item.id)}
        >
          <Text style={styles.editButtonText}>
            {editingFaceId === item.id ? "Đang sửa" : "Sửa"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteFace(item.id, item.name)}
        >
          <Text style={styles.deleteButtonText}>Xóa</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <ScrollView>
      {editingFaceId && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Chỉnh sửa khuôn mặt</Text>

          <Text style={styles.label}>Họ tên</Text>
          <TextInput
            style={styles.input}
            placeholder="Nhập họ tên..."
            placeholderTextColor={Colors.textMuted}
            value={editFaceName}
            onChangeText={setEditFaceName}
          />

          <Text style={styles.label}>Vai trò</Text>
          <View style={styles.roleButtons}>
            {["Nhân viên", "Quản trị viên", "Khách"].map((role) => (
              <TouchableOpacity
                key={role}
                style={[
                  styles.roleButton,
                  editFaceRole === role && styles.roleButtonActive,
                ]}
                onPress={() => setEditFaceRole(role)}
              >
                <Text
                  style={[
                    styles.roleButtonText,
                    editFaceRole === role && styles.roleButtonTextActive,
                  ]}
                >
                  {role}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Ghi chú</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Thông tin bổ sung..."
            placeholderTextColor={Colors.textMuted}
            value={editFaceNote}
            onChangeText={setEditFaceNote}
            multiline
            numberOfLines={3}
          />

          <View style={styles.editActions}>
            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleUpdateFace}
            >
              <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancelEdit}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Text style={styles.panelTitle}>Danh sách khuôn mặt</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{faces.length}</Text>
          </View>
        </View>

        {faces.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>👤</Text>
            <Text style={styles.emptyText}>
              Chưa có khuôn mặt nào được đăng ký.{"\n"}
              Thêm khuôn mặt mới bên dưới.
            </Text>
          </View>
        ) : (
          <FlatList
            data={faces}
            keyExtractor={(item) => item.id}
            renderItem={renderFaceItem}
            scrollEnabled={false}
            contentContainerStyle={styles.faceList}
          />
        )}
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Thêm khuôn mặt mới</Text>
        <Text style={styles.panelSubtitle}>
          Đăng ký khuôn mặt mới vào hệ thống.
        </Text>

        <Text style={styles.label}>Họ tên</Text>
        <TextInput
          style={styles.input}
          placeholder="Ví dụ: Lê Quốc Khánh"
          placeholderTextColor={Colors.textMuted}
          value={newFaceName}
          onChangeText={setNewFaceName}
          editable={!isProcessing && !isCapturing}
        />

        <Text style={styles.label}>Vai trò</Text>
        <View style={styles.roleButtons}>
          {["Nhân viên", "Quản trị viên", "Khách"].map((role) => (
            <TouchableOpacity
              key={role}
              style={[
                styles.roleButton,
                newFaceRole === role && styles.roleButtonActive,
              ]}
              onPress={() => setNewFaceRole(role)}
              disabled={isProcessing || isCapturing}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  newFaceRole === role && styles.roleButtonTextActive,
                ]}
              >
                {role}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Ghi chú (tùy chọn)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Thông tin bổ sung (tuỳ chọn)"
          placeholderTextColor={Colors.textMuted}
          value={newFaceNote}
          onChangeText={setNewFaceNote}
          multiline
          numberOfLines={3}
          editable={!isProcessing && !isCapturing}
        />

        <TouchableOpacity
          style={[
            styles.addButton,
            (isProcessing || isCapturing) && styles.addButtonDisabled,
          ]}
          onPress={startCameraCapture}
          disabled={isProcessing || isCapturing}
        >
          {isProcessing && !isCapturing ? (
            <ActivityIndicator color={Colors.textPrimary} />
          ) : (
            <Text style={styles.addButtonText}>
              {isCapturing
                ? `Đang chụp ảnh... ${captureCountdown}s`
                : "Lưu khuôn mặt"}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal
        visible={isCapturing}
        animationType="slide"
        transparent={false}
        onRequestClose={handleCancelCapture}
      >
        <View style={styles.cameraContainer}>
          <CameraView ref={cameraRef} style={styles.camera} facing="front" />
          <View style={styles.countdownOverlay}>
            <Text style={styles.countdownText}>{captureCountdown}</Text>
            <Text style={styles.countdownSubtext}>
              Đang chụp ảnh... Vui lòng giữ khuôn mặt ổn định
            </Text>
          </View>
          <TouchableOpacity
            style={styles.cancelCameraButton}
            onPress={handleCancelCapture}
          >
            <Text style={styles.cancelCameraButtonText}>Hủy</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
  },
  panel: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  panelTitle: {
    fontSize: FontSizes.xl,
    fontWeight: "600",
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },
  badge: {
    backgroundColor: Colors.badgeBackground,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  badgeText: {
    fontSize: FontSizes.sm,
    fontWeight: "600",
    color: Colors.badgeText,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: Spacing.xxxl,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: Spacing.lg,
    opacity: 0.5,
  },
  emptyText: {
    fontSize: FontSizes.md,
    color: Colors.textMuted,
    textAlign: "center",
    lineHeight: 22,
  },
  faceList: {
    gap: Spacing.sm,
  },
  faceItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  faceAvatar: {
    width: 50,
    height: 50,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    marginRight: Spacing.md,
  },
  faceInitials: {
    fontSize: FontSizes.lg,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  faceInfo: {
    flex: 1,
  },
  faceName: {
    fontSize: FontSizes.lg,
    color: Colors.textPrimary,
    fontWeight: "600",
  },
  faceRole: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  faceNote: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    marginTop: 4,
    fontStyle: "italic",
  },
  faceTimestamp: {
    fontSize: FontSizes.xs,
    color: Colors.textMuted,
    marginTop: 4,
  },
  actionButtons: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  editButton: {
    backgroundColor: Colors.backgroundSecondary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  editButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  editButtonText: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  deleteButton: {
    backgroundColor: "transparent",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.error,
  },
  deleteButtonText: {
    fontSize: FontSizes.sm,
    color: Colors.error,
    fontWeight: "500",
  },
  editActions: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  saveButton: {
    flex: 1,
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  saveButtonText: {
    fontSize: FontSizes.md,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: Colors.backgroundSecondary,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelButtonText: {
    fontSize: FontSizes.md,
    fontWeight: "500",
    color: Colors.textSecondary,
  },
  label: {
    fontSize: FontSizes.md,
    fontWeight: "500",
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  input: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: FontSizes.md,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  textArea: {
    height: 80,
    textAlignVertical: "top",
  },
  roleButtons: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  roleButton: {
    flex: 1,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  roleButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  roleButtonText: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  roleButtonTextActive: {
    color: Colors.textPrimary,
  },
  addButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    alignItems: "center",
    marginTop: Spacing.xl,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    fontSize: FontSizes.lg,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
  panelSubtitle: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    marginTop: -Spacing.md,
  },
  instructionText: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
    lineHeight: 24,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  camera: {
    flex: 1,
  },
  countdownOverlay: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -75 }, { translateY: -75 }],
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    alignItems: "center",
    justifyContent: "center",
    width: 150,
    height: 150,
  },
  countdownText: {
    fontSize: 48,
    fontWeight: "bold",
    color: Colors.textPrimary,
  },
  countdownSubtext: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: Spacing.sm,
    position: "absolute",
    bottom: -60,
    left: -50,
    right: -50,
  },
  cancelCameraButton: {
    position: "absolute",
    bottom: Spacing.xxxl,
    left: Spacing.xl,
    right: Spacing.xl,
    backgroundColor: Colors.error,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  cancelCameraButtonText: {
    fontSize: FontSizes.lg,
    fontWeight: "600",
    color: Colors.textPrimary,
  },
});

export default FacesScreen;
