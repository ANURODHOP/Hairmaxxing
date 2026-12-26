import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STUDIO } from '../theme/tokens';
import {
  Badge,
  Card,
  LoadingState,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

function showAlert(title, message) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}: ${message}`);
    return;
  }
  Alert.alert(title, message);
}

const FALLBACK_PLANS = [
  {
    identifier: '__weekly',
    title: 'Weekly',
    price: '$6.00',
    period: '/week',
    pricePerMonth: '24.00',
    description: 'Billed weekly. Flexible short-term access.',
    rawPackage: null,
  },
  {
    identifier: '__monthly',
    title: 'Monthly',
    price: '$22.00',
    period: '/month',
    pricePerMonth: '22.00',
    description: 'Billed monthly. Recommended for steady tracking.',
    badge: 'Most Popular',
    rawPackage: null,
  },
  {
    identifier: '__3month',
    title: '3 Months',
    price: '$59.00',
    period: '/3 months',
    pricePerMonth: '19.67',
    description: 'Billed quarterly. Matches the full 90-day protocol.',
    badge: 'Best Value',
    rawPackage: null,
  },
];

const DELIVERABLES = [
  {
    icon: 'scan-outline',
    title: 'Three-Angle Assessment',
    desc: 'Structured scoring across hairline, density, thickness, scalp health, shed control, and DHT blocking.',
  },
  {
    icon: 'trending-up-outline',
    title: '12-Week Growth Trajectory',
    desc: 'Baseline-to-target projections updated as you complete weekly milestone check-ins.',
  },
  {
    icon: 'calendar-outline',
    title: '90-Day Daily Protocol',
    desc: 'Personalized routine with scheduled wash days, targeted treatments, and offline sync.',
  },
  {
    icon: 'document-text-outline',
    title: 'Weekly Progress Reviews',
    desc: 'Structured summaries reviewing consistency, milestones, and focus areas each week.',
  },
];

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;

  const [packages] = useState(FALLBACK_PLANS);
  const [selectedPackageId, setSelectedPackageId] = useState('__monthly');
  const [loading, setLoading] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [packagesLoading] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      if (!user) {
        setIsChecking(false);
        return;
      }
      try {
        const res = await api.getUserStatus();
        if (res.isSubscribed) {
          router.replace('/month');
          return;
        }
        setIsChecking(false);
      } catch (error) {
        console.warn('Dashboard check warning:', error?.message || error);
        setIsChecking(false);
      }
    };
    checkAccess();
  }, [user, router]);

  const handleSubscribe = () => {
    const displayPlans = packages.length > 0 ? packages : FALLBACK_PLANS;
    const activeId = selectedPackageId || displayPlans[1]?.identifier;
    const selectedPkg = displayPlans.find((p) => p.identifier === activeId);

    router.push({
      pathname: '/DemoCheckout',
      params: {
        planId: selectedPkg.identifier.replace('__', ''),
        price: selectedPkg.price,
        title: selectedPkg.title,
      },
    });
  };

  const handleRestorePurchases = async () => {
    setLoading(true);
    try {
      const result = await api.restorePurchase();
      if (result.success && result.isPremium) {
        showAlert('Success', 'Your purchases have been restored.');
        router.replace('/month');
      } else if (result.success) {
        showAlert('No Purchases', 'No previous purchases found to restore.');
      } else {
        showAlert('Error', result.message || 'Failed to restore purchases.');
      }
    } catch (error) {
      console.error('Restore error:', error);
      showAlert('Error', 'Could not restore purchases.');
    } finally {
      setLoading(false);
    }
  };

  if (isChecking) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor={STUDIO.bg} />
        <LoadingState label="Checking membership status…" />
      </SafeAreaView>
    );
  }

  const displayPlans = packages.length > 0 ? packages : FALLBACK_PLANS;
  const effectiveSelectedId = selectedPackageId || displayPlans[1]?.identifier;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={STUDIO.bg} />

      <ScrollView
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollDesktop]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.shell}>
          <View style={styles.topBar}>
            <TouchableOpacity
              onPress={() => router.push('/Analyze')}
              style={styles.backBtn}
              hitSlop={10}
            >
              <Ionicons name="arrow-back" size={18} color={STUDIO.textSecondary} />
              <Text style={styles.backTxt}>Analysis</Text>
            </TouchableOpacity>
            <View style={styles.brandInline}>
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkTxt}>H</Text>
              </View>
              <Text style={styles.brandName}>Hairmaxxing</Text>
            </View>
          </View>

          <View style={[styles.layout, isDesktop ? styles.layoutRow : styles.layoutCol]}>
            {/* Left column: Program overview & deliverables */}
            <View style={[styles.leftCol, isDesktop && { flex: 1.05 }]}>
              <Badge label="MEMBERSHIP" tone="brand" />
              <Text style={styles.title}>HairMaxxing Pro</Text>
              <Text style={styles.subtitle}>
                Access the full 90-day care protocol, weekly progress reviews, and longitudinal
                density tracking built on top of your baseline report.
              </Text>

              <Card style={styles.deliverablesCard} padded={false}>
                {DELIVERABLES.map((item, idx) => (
                  <View
                    key={item.title}
                    style={[
                      styles.deliverableRow,
                      idx < DELIVERABLES.length - 1 && styles.deliverableBorder,
                    ]}
                  >
                    <View style={styles.deliverableIcon}>
                      <Ionicons name={item.icon} size={17} color={STUDIO.brand} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.deliverableTitle}>{item.title}</Text>
                      <Text style={styles.deliverableDesc}>{item.desc}</Text>
                    </View>
                  </View>
                ))}
              </Card>
            </View>

            {/* Right column: Plan selector & checkout CTA */}
            <View style={[styles.rightCol, isDesktop && { flex: 0.95 }]}>
              <Card style={styles.planPanel}>
                <SectionLabel style={{ marginBottom: 14 }}>Choose Your Plan</SectionLabel>

                <View style={styles.planList}>
                  {displayPlans.map((pkg) => {
                    const isSelected = effectiveSelectedId === pkg.identifier;
                    return (
                      <TouchableOpacity
                        key={pkg.identifier}
                        activeOpacity={0.85}
                        onPress={() => setSelectedPackageId(pkg.identifier)}
                        style={[styles.planCard, isSelected && styles.planCardSelected]}
                      >
                        <View style={styles.planHeaderRow}>
                          <View style={styles.planTitleRow}>
                            <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                              {isSelected ? <View style={styles.radioInner} /> : null}
                            </View>
                            <Text style={styles.planName}>{pkg.title}</Text>
                          </View>
                          {pkg.badge ? (
                            <Badge
                              label={pkg.badge}
                              tone={isSelected ? 'brand' : 'neutral'}
                            />
                          ) : null}
                        </View>

                        <View style={styles.planPriceBlock}>
                          <View style={styles.priceLine}>
                            <Text style={[styles.planPrice, STUDIO.tabular]}>{pkg.price}</Text>
                            <Text style={styles.planInterval}>{pkg.period}</Text>
                          </View>
                          <Text style={[styles.planSub, STUDIO.tabular]}>
                            ${pkg.pricePerMonth}/month effective · {pkg.description}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <StudioButton
                  label="Unlock Premium →"
                  onPress={handleSubscribe}
                  loading={loading}
                  disabled={packagesLoading}
                  fullWidth
                  style={{ marginTop: 18 }}
                />

                <StudioButton
                  label="Restore purchases"
                  variant="ghost"
                  onPress={handleRestorePurchases}
                  disabled={loading || packagesLoading}
                  fullWidth
                  style={{ marginTop: 6 }}
                />

                <Text style={styles.termsText}>
                  Demo checkout mode enabled. Cancel anytime with zero hidden charges.
                </Text>
              </Card>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: STUDIO.bg,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 40,
  },
  scrollDesktop: {
    paddingHorizontal: 36,
    paddingTop: 32,
    paddingBottom: 56,
  },
  shell: {
    width: '100%',
    maxWidth: STUDIO.layout.maxContentWidth,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 20,
    marginBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: STUDIO.radius.md,
    borderWidth: 1,
    borderColor: STUDIO.border,
    backgroundColor: STUDIO.surface,
    ...STUDIO.webPointer,
  },
  backTxt: {
    color: STUDIO.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  brandInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 26,
    height: 26,
    borderRadius: STUDIO.radius.sm,
    backgroundColor: STUDIO.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkTxt: {
    color: STUDIO.textInverse,
    fontSize: 13,
    fontWeight: '800',
  },
  brandName: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  layout: {
    gap: 28,
  },
  layoutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  layoutCol: {
    flexDirection: 'column',
  },
  leftCol: {
    gap: 14,
  },
  title: {
    color: STUDIO.text,
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.9,
    lineHeight: 40,
  },
  subtitle: {
    color: STUDIO.textSecondary,
    fontSize: 14.5,
    lineHeight: 22,
    maxWidth: 460,
  },
  deliverablesCard: {
    marginTop: 10,
    overflow: 'hidden',
  },
  deliverableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 18,
  },
  deliverableBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  deliverableIcon: {
    width: 34,
    height: 34,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surfaceElevated,
    borderWidth: 1,
    borderColor: STUDIO.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliverableTitle: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  deliverableDesc: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  rightCol: {
    width: '100%',
  },
  planPanel: {
    padding: 22,
  },
  planList: {
    gap: 10,
  },
  planCard: {
    borderWidth: 1,
    borderColor: STUDIO.border,
    backgroundColor: STUDIO.surfaceInset,
    borderRadius: STUDIO.radius.md,
    padding: 16,
    gap: 10,
    ...STUDIO.webPointer,
  },
  planCardSelected: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.surfaceElevated,
  },
  planHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: STUDIO.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: STUDIO.brand,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: STUDIO.brand,
  },
  planName: {
    color: STUDIO.text,
    fontSize: 15,
    fontWeight: '600',
  },
  planPriceBlock: {
    paddingLeft: 28,
    gap: 4,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  planPrice: {
    color: STUDIO.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  planInterval: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
  },
  planSub: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  termsText: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 16,
  },
});
