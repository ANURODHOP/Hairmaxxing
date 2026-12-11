import React from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

const TABS = [
  { id: 'journey', label: 'Journey', icon: 'compass-outline', activeIcon: 'compass', route: '/month' },
  { id: 'potential', label: 'Potential', icon: 'analytics-outline', activeIcon: 'analytics', route: '/potential' },
  { id: 'streak', label: 'Streak', icon: 'flame-outline', activeIcon: 'flame', route: '/streak' },
  { id: 'profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person', route: '/Profile' },
];

export default function BottomNavbar({ activeTab = 'journey' }) {
  const router = useRouter();

  return (
    <View style={styles.nav}>
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <TouchableOpacity
            key={tab.id}
            style={styles.navItem}
            onPress={() => router.push(tab.route)}
            activeOpacity={0.75}
          >
            <View style={[styles.navChip, isActive && styles.navActiveChip]}>
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={20}
                color={isActive ? COLORS.primary : '#8E8E93'}
              />
            </View>
            <Text style={isActive ? styles.navLabelActive : styles.navLabel}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    backgroundColor: '#050505',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 8,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  navChip: {
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 5,
  },
  navActiveChip: {
    backgroundColor: 'rgba(0,200,83,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0,200,83,0.28)',
  },
  navLabel: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  navLabelActive: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
