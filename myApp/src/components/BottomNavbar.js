import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { NAV_ITEMS } from './AppShell';
import { STUDIO } from '../theme/tokens';

const BottomNavbar = ({ activeTab }) => {
  const router = useRouter();

  return (
    <View style={styles.bar}>
      {NAV_ITEMS.map((item) => {
        const active = item.id === activeTab;
        return (
          <TouchableOpacity
            key={item.id}
            style={styles.item}
            activeOpacity={0.78}
            onPress={() => {
              if (!active) router.push(item.route);
            }}
          >
            <View style={[styles.iconPill, active && styles.iconPillActive]}>
              <Ionicons
                name={active ? item.activeIcon : item.icon}
                size={19}
                color={active ? STUDIO.brandBright : STUDIO.textMuted}
              />
            </View>
            <Text style={[styles.label, active && styles.labelActive]} numberOfLines={1}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: STUDIO.sidebar,
    borderTopWidth: 1,
    borderTopColor: STUDIO.border,
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 22 : 8,
  },
  item: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    ...STUDIO.webPointer,
  },
  iconPill: {
    width: 40,
    height: 28,
    borderRadius: STUDIO.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: STUDIO.brandSoft,
  },
  label: {
    color: STUDIO.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  labelActive: {
    color: STUDIO.text,
    fontWeight: '700',
  },
});

export default BottomNavbar;
