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
import { FONTS, STUDIO } from '../theme/tokens';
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
    icon: 'flame-outline',
    activeIcon: 'flame',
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

const webAttr = (attrs: Record<string, string>) =>
  Platform.OS === 'web' ? ({ dataSet: attrs } as any) : {};

interface AppShellProps {
  activeTab: NavTabId;
  children: React.ReactNode;
  hideMobileNav?: boolean;
}

/**
 * Responsive application shell for Section B (Warm Atelier).
 * - Desktop (>= 980px): 248px warm espresso sidebar + centered editorial stage.
 * - Mobile / Tablet (< 980px): slim branded top bar + >= 48px touch-target bottom tab bar.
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
  const isTiny = width < 360;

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
              <View style={{ flex: 1 }}>
                <Text style={styles.brandName}>Hairmaxxing</Text>
                <Text style={styles.brandTag}>Care Atelier</Text>
              </View>
            </View>

            <View style={styles.navList}>
              <Text style={styles.navGroupLabel}>WORKSPACE</Text>
              {NAV_ITEMS.map((item) => {
                const active = item.id === activeTab;
                return (
                  <TouchableOpacity
                    key={item.id}
                    {...webAttr({ hmNav: 'true' })}
                    onPress={() => navigate(item)}
                    activeOpacity={0.8}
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
                      color={active ? STUDIO.brandBright : STUDIO.textMuted}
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

            <View style={styles.sidebarCallout}>
              <Text style={styles.calloutEyebrow}>LOCAL MODEL</Text>
              <Text style={styles.calloutText}>
                Private trichology scoring runs directly on this device.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.sidebarFooter}
              onPress={() => router.push('/Profile')}
              activeOpacity={0.8}
            >
              <View style={styles.avatarDot}>
                <Text style={styles.avatarInitial}>
                  {(isOfflineGuest ? 'G' : user?.displayName?.[0] || 'M').toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.accountTitle} numberOfLines={1}>
                  {isOfflineGuest ? 'Guest Member' : user?.displayName || 'Member'}
                </Text>
                <Text style={styles.accountSub} numberOfLines={1}>
                  {accountLabel}
                </Text>
              </View>
              <View style={styles.onlineDot} />
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.main}>
          {/* Slim intentional mobile/tablet top header */}
          {!isDesktop && !hideMobileNav ? (
            <View style={styles.mobileHeader}>
              <View style={styles.mobileBrand}>
                <View style={styles.mobileBrandMark}>
                  <Text style={styles.mobileBrandMarkText}>H</Text>
                </View>
                <Text style={styles.mobileBrandName}>Hairmaxxing</Text>
              </View>
              <View style={styles.mobileStatusPill}>
                <View style={styles.onlineDot} />
                <Text style={styles.mobileStatusTxt} numberOfLines={1}>
                  {isOfflineGuest ? 'Offline' : 'Synced'}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.contentColumn}>{children}</View>

          {!isDesktop && !hideMobileNav ? (
            <View style={styles.bottomNav}>
              {NAV_ITEMS.map((item) => {
                const active = item.id === activeTab;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => navigate(item)}
                    activeOpacity={0.78}
                    style={[styles.bottomItem, active && styles.bottomItemActive]}
                  >
                    <View style={[styles.bottomIconPill, active && styles.bottomIconPillActive]}>
                      <Ionicons
                        name={active ? item.activeIcon : item.icon}
                        size={19}
                        color={active ? STUDIO.brandBright : STUDIO.textMuted}
                      />
                    </View>
                    <Text
                      style={[
                        styles.bottomLabel,
                        isTiny && { fontSize: 9.5 },
                        active && styles.bottomLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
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
    width: '100%',
  },
  frame: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: STUDIO.bg,
    width: '100%',
  },

  // Desktop Sidebar
  sidebar: {
    width: STUDIO.layout.sidebarWidth,
    backgroundColor: STUDIO.sidebar,
    borderRightWidth: 1,
    borderRightColor: STUDIO.border,
    paddingHorizontal: 16,
    paddingVertical: 24,
    justifyContent: 'space-between',
    gap: 16,
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 6,
    marginBottom: 14,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: '#18130E',
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '700',
  },
  brandName: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 18,
    fontWeight: '500',
    letterSpacing: -0.3,
    lineHeight: 20,
  },
  brandTag: {
    color: STUDIO.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  navList: {
    flex: 1,
    gap: 4,
  },
  navGroupLabel: {
    color: STUDIO.textMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  sidebarItem: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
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
    top: 10,
    bottom: 10,
    width: 2.5,
    borderRadius: 2,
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

  sidebarCallout: {
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    padding: 13,
    gap: 5,
  },
  calloutEyebrow: {
    color: STUDIO.brandBright,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  calloutText: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
  },

  sidebarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 14,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: STUDIO.borderSubtle,
    ...STUDIO.webPointer,
  },
  avatarDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: STUDIO.brandBright,
    fontSize: 12.5,
    fontWeight: '700',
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
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: STUDIO.positive,
  },

  // Mobile Top Header
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: STUDIO.sidebar,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  mobileBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  mobileBrandMark: {
    width: 26,
    height: 26,
    borderRadius: STUDIO.radius.sm,
    backgroundColor: STUDIO.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBrandMarkText: {
    color: '#18130E',
    fontFamily: FONTS.serif,
    fontSize: 14,
    fontWeight: '700',
  },
  mobileBrandName: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 17,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  mobileStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: STUDIO.radius.pill,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.border,
  },
  mobileStatusTxt: {
    color: STUDIO.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },

  // Main Region
  main: {
    flex: 1,
    minWidth: 0,
    backgroundColor: STUDIO.bg,
  },
  contentColumn: {
    flex: 1,
    width: '100%',
    minWidth: 0,
  },

  // Mobile Bottom Navigation (>= 48px touch targets, safe at 320px)
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: STUDIO.sidebar,
    borderTopWidth: 1,
    borderTopColor: STUDIO.border,
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 22 : 8,
  },
  bottomItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
    ...STUDIO.webPointer,
  },
  bottomItemActive: {},
  bottomIconPill: {
    width: 40,
    height: 28,
    borderRadius: STUDIO.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomIconPillActive: {
    backgroundColor: STUDIO.brandSoft,
  },
  bottomLabel: {
    color: STUDIO.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  bottomLabelActive: {
    color: STUDIO.text,
    fontWeight: '700',
  },
});
