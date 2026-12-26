import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Image,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FONTS, STUDIO } from '../theme/tokens';
import {
  Badge,
  Card,
  LoadingState,
  SectionLabel,
  StudioButton,
} from '../components/ui/Primitives';

const MEMBERSHIP_HERO = require('../assets/editorial-membership.jpg');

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
    description: 'Flexible short-term access',
    rawPackage: null,
  },
  {
    identifier: '__monthly',
    title: 'Monthly',
    price: '$22.00',
    period: '/month',
    pricePerMonth: '22.00',
    description: 'Recommended for steady tracking',
    badge: 'Most Popular',
    rawPackage: null,
  },
  {
    identifier: '__3month',
    title: '3 Months',
    price: '$59.00',
    period: '/3 months',
    pricePerMonth: '19.67',
    description: 'Matches the full 90-day protocol',
    badge: 'Best Value',
    rawPackage: null,
  },
];

const DELIVERABLES = [
  {
    icon: 'scan-outline',
    title: 'Three-Angle Clinical Scoring',
    desc: 'Hairline, density, caliber, scalp health, shed control & DHT defense.',
  },
  {
    icon: 'analytics-outline',
    title: '12-Week Growth Trajectory',
    desc: 'Interactive radar and weekly projections updated with each check-in.',
  },
  {
    icon: 'calendar-outline',
    title: '90-Day Tailored Protocol',
    desc: 'Wash cadence, targeted treatments, and seamless offline persistence.',
  },
  {
    icon: 'document-text-outline',
    title: 'Editorial Weekly Reviews',
    desc: 'Structured summaries tracking consistency, wins & focus areas.',
  },
];

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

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
        contentContainerStyle={[
          styles.scrollContent,
          isTiny && styles.scrollTiny,
          isDesktop && styles.scrollDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.shell}>
          <View style={styles.topBar}>
            <TouchableOpacity
              onPress={() => router.push('/Analyze')}
              style={styles.backBtn}
              hitSlop={10}
            >
              <Ionicons name="arrow-back" size={16} color={STUDIO.textSecondary} />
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
            {/* Left Editorial Showcase */}
            <View style={[styles.leftCol, isDesktop && { flex: 1.05 }]}>
              <View style={[styles.photoCard, STUDIO.shadowLift]}>
                <Image
                  source={MEMBERSHIP_HERO}
                  style={styles.photoImg}
                  resizeMode="cover"
                />
                <LinearGradient
                  colors={['rgba(15,14,13,0.06)', 'rgba(15,14,13,0.88)']}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.photoCaption}>
                  <Badge label="MEMBERSHIP" tone="cream" />
                  <Text style={[styles.heroTitle, isTiny && { fontSize: 28 }]}>
                    HairMaxxing Pro
                  </Text>
                  <Text style={styles.heroSub}>
                    Your full 90-day care atelier, clinical check-ins &amp; weekly intelligence.
                  </Text>
                </View>
              </View>

              <Card padded={false} style={styles.deliverablesCard}>
                {DELIVERABLES.map((item, idx) => (
                  <View
                    key={item.title}
                    style={[
                      styles.deliverableRow,
                      idx < DELIVERABLES.length - 1 && styles.deliverableBorder,
                    ]}
                  >
                    <View style={styles.deliverableIcon}>
                      <Ionicons name={item.icon} size={17} color={STUDIO.brandBright} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.deliverableTitle}>{item.title}</Text>
                      <Text style={styles.deliverableDesc}>{item.desc}</Text>
                    </View>
                  </View>
                ))}
              </Card>
            </View>

            {/* Right Cream Membership Card */}
            <View style={[styles.rightCol, isDesktop && { flex: 0.95 }]}>
              <Card variant="cream" style={styles.planPanel}>
                <SectionLabel onCream style={{ marginBottom: 4 }}>
                  Membership Tier
                </SectionLabel>
                <Text style={styles.panelTitle}>Choose Your Plan</Text>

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
                            <Text style={[styles.planName, isSelected && { color: STUDIO.text }]}>
                              {pkg.title}
                            </Text>
                          </View>
                          {pkg.badge ? (
                            <View
                              style={[
                                styles.planBadge,
                                isSelected ? styles.planBadgeActive : styles.planBadgeIdle,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.planBadgeTxt,
                                  { color: isSelected ? '#18130E' : STUDIO.inkOnCream },
                                ]}
                              >
                                {pkg.badge}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <View style={styles.planPriceBlock}>
                          <View style={styles.priceLine}>
                            <Text
                              style={[
                                styles.planPrice,
                                STUDIO.tabular,
                                isSelected && { color: STUDIO.text },
                              ]}
                            >
                              {pkg.price}
                            </Text>
                            <Text
                              style={[
                                styles.planInterval,
                                isSelected && { color: STUDIO.textSecondary },
                              ]}
                            >
                              {pkg.period}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.planSub,
                              STUDIO.tabular,
                              isSelected && { color: STUDIO.textSecondary },
                            ]}
                          >
                            ${pkg.pricePerMonth}/mo effective · {pkg.description}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <StudioButton
                  label="Unlock Premium →"
                  variant="copper"
                  onPress={handleSubscribe}
                  loading={loading}
                  disabled={packagesLoading}
                  fullWidth
                  style={{ marginTop: 18 }}
                />

                <StudioButton
                  label="Restore purchases"
                  variant="creamOutline"
                  onPress={handleRestorePurchases}
                  disabled={loading || packagesLoading}
                  fullWidth
                  style={{ marginTop: 8 }}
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
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  scrollTiny: {
    paddingHorizontal: 12,
  },
  scrollDesktop: {
    paddingHorizontal: 36,
    paddingTop: 28,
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
    paddingBottom: 16,
    marginBottom: 22,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  backBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: STUDIO.radius.pill,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    backgroundColor: STUDIO.surface,
    ...STUDIO.webPointer,
  },
  backTxt: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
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
    backgroundColor: STUDIO.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkTxt: {
    color: '#18130E',
    fontFamily: FONTS.serif,
    fontSize: 14,
    fontWeight: '700',
  },
  brandName: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 17,
    fontWeight: '500',
  },

  layout: {
    gap: 20,
  },
  layoutRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  layoutCol: {
    flexDirection: 'column',
  },
  leftCol: {
    gap: 16,
  },

  photoCard: {
    width: '100%',
    aspectRatio: 16 / 10,
    minHeight: 200,
    borderRadius: STUDIO.radius.xl,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    justifyContent: 'flex-end',
  },
  photoImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  photoCaption: {
    padding: 20,
    gap: 8,
  },
  heroTitle: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 34,
    fontWeight: '500',
    letterSpacing: -0.6,
    lineHeight: 38,
  },
  heroSub: {
    color: 'rgba(246, 241, 233, 0.84)',
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 420,
  },

  deliverablesCard: {
    overflow: 'hidden',
  },
  deliverableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
    padding: 16,
  },
  deliverableBorder: {
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  deliverableIcon: {
    width: 34,
    height: 34,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.brandSoft,
    borderWidth: 1,
    borderColor: STUDIO.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliverableTitle: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  deliverableDesc: {
    color: STUDIO.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },

  rightCol: {
    width: '100%',
  },
  planPanel: {
    padding: 22,
  },
  panelTitle: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '500',
    marginBottom: 16,
  },
  planList: {
    gap: 10,
  },
  planCard: {
    borderWidth: 1.5,
    borderColor: 'rgba(26, 22, 19, 0.14)',
    backgroundColor: 'rgba(26, 22, 19, 0.03)',
    borderRadius: STUDIO.radius.md,
    padding: 15,
    gap: 8,
    ...STUDIO.webPointer,
  },
  planCardSelected: {
    backgroundColor: '#1A1613',
    borderColor: '#1A1613',
  },
  planHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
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
    borderColor: 'rgba(26, 22, 19, 0.35)',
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
    color: STUDIO.inkOnCream,
    fontSize: 15,
    fontWeight: '700',
  },
  planBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: STUDIO.radius.pill,
  },
  planBadgeActive: {
    backgroundColor: STUDIO.brand,
  },
  planBadgeIdle: {
    backgroundColor: 'rgba(26, 22, 19, 0.08)',
  },
  planBadgeTxt: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  planPriceBlock: {
    paddingLeft: 28,
    gap: 3,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  planPrice: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  planInterval: {
    color: STUDIO.mutedOnCream,
    fontSize: 12.5,
  },
  planSub: {
    color: STUDIO.mutedOnCream,
    fontSize: 11.5,
    lineHeight: 16,
  },
  termsText: {
    color: STUDIO.mutedOnCream,
    fontSize: 11.5,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 16,
  },
});
