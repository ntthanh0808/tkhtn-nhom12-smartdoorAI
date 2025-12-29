import { View, Text, StyleSheet, ScrollView, FlatList } from "react-native";
import { BorderRadius, Colors, FontSizes, Spacing } from "../theme";
import { useAppData } from "../context/AppDataContext";
import { AccessLogEntry } from "../type";
import { toTimeLabel } from "../utils";

const HistoryScreen = () => {
  const { accessLog } = useAppData();

  const renderLogItem = ({ item }: { item: AccessLogEntry }) => (
    <View style={styles.logItem}>
      <View style={styles.logIcon}>
        <Text style={styles.logIconText}>🔓</Text>
      </View>

      <View style={styles.logInfo}>
        <Text style={styles.logMessage}>{item.message}</Text>
        <Text style={styles.logMeta}>
          {item.doorName} · {item.faceName}
        </Text>
      </View>

      <Text style={styles.logTime}>{toTimeLabel(item.time)}</Text>
    </View>
  );

  return (
    <ScrollView style={styles.container}>
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Text style={styles.panelTitle}>Nhật ký truy cập</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{accessLog.length}</Text>
          </View>
        </View>

        <Text style={styles.hint}>
          Lưu lại các phiên mở cửa trong vòng 24 giờ gần nhất.
        </Text>

        {accessLog.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyText}>
              Chưa có phiên mở cửa nào.{"\n"}
              Hãy thử mở cửa bằng khuôn mặt đã đăng ký.
            </Text>
          </View>
        ) : (
          <FlatList
            data={accessLog}
            keyExtractor={(item) => item.id}
            renderItem={renderLogItem}
            scrollEnabled={false}
            contentContainerStyle={styles.logList}
          />
        )}
      </View>

      {/* Statistics Summary */}
      {accessLog.length > 0 && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Thống kê</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{accessLog.length}</Text>
              <Text style={styles.statLabel}>Tổng lượt truy cập</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {new Set(accessLog.map((log) => log.faceName)).size}
              </Text>
              <Text style={styles.statLabel}>Người truy cập</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>
                {new Set(accessLog.map((log) => log.doorName)).size}
              </Text>
              <Text style={styles.statLabel}>Cửa đã mở</Text>
            </View>
          </View>

          {/* Recent visitors */}
          <View style={styles.recentSection}>
            <Text style={styles.sectionTitle}>Người truy cập gần đây</Text>
            <View style={styles.visitorList}>
              {[
                ...new Set(accessLog.slice(0, 5).map((log) => log.faceName)),
              ].map((name, index) => (
                <View key={index} style={styles.visitorChip}>
                  <Text style={styles.visitorName}>{name}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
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
    marginBottom: Spacing.sm,
  },
  panelTitle: {
    fontSize: FontSizes.xl,
    fontWeight: "600",
    color: Colors.textPrimary,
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
  hint: {
    fontSize: FontSizes.md,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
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
  logList: {
    gap: Spacing.sm,
  },
  logItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  logIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: Spacing.md,
  },
  logIconText: {
    fontSize: 20,
  },
  logInfo: {
    flex: 1,
  },
  logMessage: {
    fontSize: FontSizes.md,
    color: Colors.textPrimary,
    fontWeight: "500",
  },
  logMeta: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  logTime: {
    fontSize: FontSizes.sm,
    color: Colors.textMuted,
    marginLeft: Spacing.sm,
  },
  statsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    alignItems: "center",
  },
  statNumber: {
    fontSize: FontSizes.xxxl,
    fontWeight: "bold",
    color: Colors.primary,
  },
  statLabel: {
    fontSize: FontSizes.xs,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
    textAlign: "center",
  },
  recentSection: {
    marginTop: Spacing.xl,
  },
  sectionTitle: {
    fontSize: FontSizes.md,
    fontWeight: "600",
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  visitorList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  visitorChip: {
    backgroundColor: Colors.badgeBackground,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  visitorName: {
    fontSize: FontSizes.sm,
    color: Colors.badgeText,
    fontWeight: "500",
  },
});

export default HistoryScreen;
