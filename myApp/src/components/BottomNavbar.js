import React from 'react';
import { View, Text, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { STUDIO } from '../theme/tokens';
import { NAV_ITEMS } from './AppShell';

export default function BottomNavbar({ activeTab = 'journey' }) {
  const router = useRouter();

  return (
    <View style={styles.nav}>
      {NAV_ITEMS.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <TouchableOpacity
            key={tab.id}
            style={styles.navItem}
            onPress={() => router.push(tab.route)}
            activeOpacity={0.75}
          >
            <Ionicons
              name={isActive ? tab.activeIcon : tab.icon}
              size={20}
              color={isActive ? STUDIO.text : STUDIO.textMuted}
            />
            <Text style={isActive ? styles.navLabelActive : styles.navLabel}>
              {tab.label}
            </Text>
            <View style={[styles.indicator, { opacity: isActive ? 1 : 0 }]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    backgroundColor: STUDIO.sidebar,
    borderTopWidth: 1,
    borderTopColor: STUDIO.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    ...STUDIO.webPointer,
  },
  navLabel: {
    color: STUDIO.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  navLabelActive: {
    color: STUDIO.text,
    fontSize: 10.5,
    fontWeight: '600',
  },
  indicator: {
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: STUDIO.brand,
    marginTop: 2,
  },
});
