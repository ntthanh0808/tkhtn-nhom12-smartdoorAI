import { NavigationContainer } from "@react-navigation/native";
import { View, Text, StyleSheet } from "react-native";
import { Colors, FontSizes } from "../theme";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { RootTabParamList } from "../type";
import { UnlockScreen, FacesScreen } from "../screens";
import HistoryScreen from "../screens/HistoryScreen";

const Tab = createBottomTabNavigator<RootTabParamList>();

type TabIconProps = {
  name: string;
  focused: boolean;
};

const TabIcon = ({ name, focused }: TabIconProps) => {
  const getIcon = () => {
    switch (name) {
      case "Unlock":
        return "🔐";
      case "Faces":
        return "👤";
      case "History":
        return "📋";
      default:
        return "⚪";
    }
  };

  return <Text>{getIcon()}</Text>;
};

const AppNavigator = () => {
  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused }) => (
            <TabIcon name={route.name} focused={focused} />
          ),
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabLabel,
          headerStyle: styles.header,
          headerTitleStyle: styles.headerTitle,
          headerTintColor: Colors.textPrimary,
        })}
      >
        <Tab.Screen
          name="Unlock"
          component={UnlockScreen}
          options={{
            title: "Mở cửa",
            headerTitle: () => (
              <View style={styles.headerContainer}>
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeText}>Face Secure</Text>
                </View>
                <Text style={styles.headerSubtitle}>
                  Hệ thống mở khoá bằng gương mặt
                </Text>
              </View>
            ),
          }}
        />

        <Tab.Screen
          name="Faces"
          component={FacesScreen}
          options={{
            title: "Khuôn mặt",
            headerTitle: "Quản lý khuôn mặt",
          }}
        />

        <Tab.Screen
          name="History"
          component={HistoryScreen}
          options={{
            title: "Nhật ký",
            headerTitle: "Nhật ký truy cập",
          }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.surface,
    borderTopColor: Colors.border,
    borderTopWidth: 1,
    paddingBottom: 8,
    paddingTop: 8,
    height: 65,
  },
  tabLabel: {
    fontSize: FontSizes.xs,
    fontWeight: "500",
    marginTop: 4,
  },
  header: {
    backgroundColor: Colors.surface,
    elevation: 0,
    shadowOpacity: 0,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    color: Colors.textPrimary,
    fontSize: FontSizes.xl,
    fontWeight: "600",
  },
  headerContainer: {
    alignItems: "center",
  },
  headerBadge: {
    backgroundColor: Colors.badgeBackground,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 4,
  },
  headerBadgeText: {
    color: Colors.badgeText,
    fontSize: FontSizes.xs,
    fontWeight: "600",
  },
  headerSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
  },
  icon: {
    fontSize: 24,
    opacity: 0.6,
  },
  iconFocused: {
    opacity: 1,
  },
});

export default AppNavigator;
