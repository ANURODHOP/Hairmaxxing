import React from 'react';
import {
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { STUDIO } from '../theme/tokens';
import { useAuth } from '../context/AuthContext';

export type NavTabId = 'journey' | 'analysis' | 'potential' | 'streak' | 'profile';

interface NavItem {
  id: NavTabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  route: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'journey',
    label: 'Program',
    icon: 'calendar-outline',
    activeIcon: 'calendar',
    route: '/month',
  },
  {
    id: 'analysis',
    label: 'Analysis',
    icon: 'analytics-outline',
    activeIcon: 'analytics',
    route: '/Analyze',
  },
  {
    id: 'potential',
    label: 'Outlook',
    icon: 'trending-up-outline',
    activeIcon: 'trending-up',
    route: '/potential',
  },
  {
    id: 'streak',
    label: 'Streak',
    icon: 'ribbon-outline',
    activeIcon: 'ribbon',
    route: '/streak',
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: 'person-outline',
    activeIcon: 'person',
    route: '/Profile',
  },
];

interface AppShellProps {
  activeTab: NavTabId;
  children: React.ReactNode;
  hideMobileNav?: boolean;
}

/**
 * Responsive application chrome for Section B (main Hairmaxxing platform).
 * - Desktop / wide tablet (>= 900px): architectural left sidebar + centered main column.
 * - Mobile / compact (< 900px): full-bleed canvas + crisp bottom tab bar.
 */
export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  children,
  hideMobileNav = false,
}) => {
  const { width } = useWindowDimensions();
  const router = useRouter();
  const { user, isOfflineGuest } = useAuth();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;

  const accountLabel = isOfflineGuest
    ? 'Offline workspace'
    : user?.email || user?.displayName || 'Local workspace';

  const navigate = (item: NavItem) => {
    if (item.id === activeTab) return;
    router.push(item.route as any);
  };

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={STUDIO.bg} />

      <View style={styles.frame}>
        {isDesktop ? (
          <View style={styles.sidebar}>
            <View style={styles.brandBlock}>
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>H</Text>
              </View>
              <View>
                <Text style={styles.brandName}>Hairmaxxing</Text>
                <Text style={styles.brandTag}>Care Protocol</Text>
              </View>
            </View>

            <View style={styles.navList}>
              <Text style={styles.navGroupLabel}>WORKSPACE</Text>
              {NAV_ITEMS.map((item) => {
                const active = item.id === activeTab;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => navigate(item)}
                    activeOpacity={0.75}
                    style={[styles.sidebarItem, active && styles.sidebarItemActive]}
                  >
                    <View
                      style={[
                        styles.activeRail,
                        { opacity: active ? 1 : 0 },
                      ]}
                    />
                    <Ionicons
                      name={active ? item.activeIcon : item.icon}
                      size={18}
                      color={active ? STUDIO.text : STUDIO.textMuted}
                    />
                    <Text
                      style={[
                        styles.sidebarItemText,
                        active && styles.sidebarItemTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.sidebarFooter}>
              <View style={styles.accountDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.accountTitle} numberOfLines={1}>
                  {isOfflineGuest ? 'Guest Mode' : user?.displayName || 'Member'}
                </Text>
                <Text style={styles.accountSub} numberOfLines={1}>
                  {accountLabel}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.main}>
          <View style={styles.contentColumn}>{children}</View>

          {!isDesktop && !hideMobileNav ? (
            <View style={styles.bottomNav}>
              {NAV_ITEMS.map((item) => {
                const active = item.id === activeTab;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => navigate(item)}
                    activeOpacity={0.75}
                    style={styles.bottomItem}
                  >
                    <Ionicons
                      name={active ? item.activeIcon : item.icon}
                      size={20}
                      color={active ? STUDIO.text : STUDIO.textMuted}
                    />
                    <Text
                      style={[
                        styles.bottomLabel,
                        active && styles.bottomLabelActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                    <View
                      style={[
                        styles.bottomIndicator,
                        { opacity: active ? 1 : 0 },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
};

export default AppShell;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: STUDIO.bg,
  },
  frame: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: STUDIO.bg,
  },
  sidebar: {
    width: STUDIO.layout.sidebarWidth,
    backgroundColor: STUDIO.sidebar,
    borderRightWidth: 1,
    borderRightColor: STUDIO.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 22,
    justifyContent: 'space-between',
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    marginBottom: 30,
  },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: STUDIO.textInverse,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandName: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  brandTag: {
    color: STUDIO.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  navList: {
    flex: 1,
    gap: 2,
  },
  navGroupLabel: {
    color: STUDIO.textMuted,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.1,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: STUDIO.radius.md,
    position: 'relative',
    ...STUDIO.webPointer,
  },
  sidebarItemActive: {
    backgroundColor: STUDIO.surfaceElevated,
  },
  activeRail: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 2,
    borderRadius: 1,
    backgroundColor: STUDIO.brand,
  },
  sidebarItemText: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    fontWeight: '500',
  },
  sidebarItemTextActive: {
    color: STUDIO.text,
    fontWeight: '600',
  },
  sidebarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 14,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: STUDIO.borderSubtle,
  },
  accountDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: STUDIO.positive,
  },
  accountTitle: {
    color: STUDIO.text,
    fontSize: 12.5,
    fontWeight: '600',
  },
  accountSub: {
    color: STUDIO.textMuted,
    fontSize: 11,
  },
  main: {
    flex: 1,
    backgroundColor: STUDIO.bg,
  },
  contentColumn: {
    flex: 1,
    width: '100%',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: STUDIO.sidebar,
    borderTopWidth: 1,
    borderTopColor: STUDIO.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
  },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    ...STUDIO.webPointer,
  },
  bottomLabel: {
    color: STUDIO.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  bottomLabelActive: {
    color: STUDIO.text,
    fontWeight: '600',
  },
  bottomIndicator: {
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: STUDIO.brand,
    marginTop: 2,
  },
});
