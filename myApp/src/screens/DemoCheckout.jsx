import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  StatusBar,
  Alert,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { STUDIO } from '../theme/tokens';
import { Badge, Card, SectionLabel, StudioButton } from '../components/ui/Primitives';

const PAYMENT_METHODS = [
  { id: 'card', label: 'Demo Card', sub: 'Visa ending in 4242', icon: 'card-outline' },
  { id: 'upi', label: 'Demo UPI', sub: 'Instant simulated transfer', icon: 'phone-portrait-outline' },
  { id: 'wallet', label: 'Demo Wallet', sub: 'Stored sandbox balance', icon: 'wallet-outline' },
];

const DemoCheckout = () => {
  const router = useRouter();
  const { refreshUserStatus } = useAuth();
  const { planId, price, title } = useLocalSearchParams();
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState('card');
  const [success, setSuccess] = useState(false);
  const [txId, setTxId] = useState('');

  const displayTitle = title || 'Monthly';
  const displayPrice = price || '$22.00';

  const handlePay = async () => {
    setLoading(true);
    try {
      const generatedTxId = `HM-DEMO-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

      await api.demoPurchase(planId || 'monthly', generatedTxId);
      await refreshUserStatus?.();

      setTxId(generatedTxId);
      setSuccess(true);
    } catch (error) {
      const msg = error?.message || 'Something went wrong in demo checkout.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(`Payment Error: ${msg}`);
      } else {
        Alert.alert('Payment Error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    router.replace('/month');
  };

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={STUDIO.bg} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.shell}>
          {success ? (
            <Card style={styles.card}>
              <View style={styles.successIconWrap}>
                <Ionicons name="checkmark" size={26} color={STUDIO.positive} />
              </View>
              <Text style={styles.successTitle}>Payment Successful</Text>
              <Text style={styles.successSub}>
                Your HairMaxxing Pro workspace is active. You can begin Day 1 of your protocol now.
              </Text>

              <View style={styles.receiptBox}>
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>Reference</Text>
                  <Text style={[styles.receiptMono, STUDIO.tabular]}>{txId}</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>Plan</Text>
                  <Text style={styles.receiptValue}>{displayTitle}</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>Amount</Text>
                  <Text style={[styles.receiptValue, STUDIO.tabular]}>{displayPrice}</Text>
                </View>
                <View style={styles.divider} />
                <View style={styles.receiptRow}>
                  <Text style={styles.receiptLabel}>Status</Text>
                  <Badge label="Active" tone="positive" />
                </View>
              </View>

              <StudioButton
                label="Continue"
                icon="arrow-forward"
                onPress={handleContinue}
                fullWidth
              />
            </Card>
          ) : (
            <>
              <View style={styles.topRow}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
                  <Ionicons name="arrow-back" size={16} color={STUDIO.textSecondary} />
                  <Text style={styles.backTxt}>Back</Text>
                </TouchableOpacity>
                <Badge label="DEMO CHECKOUT" tone="warning" />
              </View>

              <Card style={styles.card}>
                <View style={styles.orderHeader}>
                  <View>
                    <SectionLabel>Order Summary</SectionLabel>
                    <Text style={styles.planTitle}>HairMaxxing Pro — {displayTitle}</Text>
                  </View>
                  <Text style={[styles.planPrice, STUDIO.tabular]}>{displayPrice}</Text>
                </View>

                <View style={styles.divider} />

                <SectionLabel style={{ marginBottom: 12 }}>Payment Method</SectionLabel>
                <View style={styles.methodList}>
                  {PAYMENT_METHODS.map((m) => {
                    const active = method === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.methodRow, active && styles.methodRowActive]}
                        onPress={() => setMethod(m.id)}
                        activeOpacity={0.85}
                      >
                        <View style={[styles.radio, active && styles.radioActive]}>
                          {active ? <View style={styles.radioDot} /> : null}
                        </View>
                        <Ionicons
                          name={m.icon}
                          size={18}
                          color={active ? STUDIO.brand : STUDIO.textSecondary}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.methodTitle}>{m.label}</Text>
                          <Text style={styles.methodSub}>{m.sub}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {method === 'card' ? (
                  <View style={styles.cardDetailsBox}>
                    <Text style={styles.fieldLabel}>Test Card Number</Text>
                    <Text style={[styles.fieldMono, STUDIO.tabular]}>4242 4242 4242 4242</Text>
                    <View style={styles.cardMetaRow}>
                      <View>
                        <Text style={styles.fieldLabel}>Expiry</Text>
                        <Text style={[styles.fieldMono, STUDIO.tabular]}>12 / 30</Text>
                      </View>
                      <View>
                        <Text style={styles.fieldLabel}>CVC</Text>
                        <Text style={[styles.fieldMono, STUDIO.tabular]}>123</Text>
                      </View>
                    </View>
                  </View>
                ) : null}

                <View style={styles.noticeBox}>
                  <Ionicons name="information-circle-outline" size={16} color={STUDIO.warning} />
                  <Text style={styles.noticeTxt}>
                    This is a simulated payment for demonstration purposes. No real money will be
                    charged.
                  </Text>
                </View>

                <StudioButton
                  label={`Pay ${displayPrice}`}
                  onPress={handlePay}
                  loading={loading}
                  fullWidth
                />
              </Card>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: STUDIO.bg },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingVertical: 32,
    justifyContent: 'center',
  },
  shell: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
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
  card: {
    padding: 24,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 12,
  },
  planTitle: {
    color: STUDIO.text,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 6,
  },
  planPrice: {
    color: STUDIO.text,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  divider: {
    height: 1,
    backgroundColor: STUDIO.borderSubtle,
    marginVertical: 18,
  },
  methodList: {
    gap: 8,
    marginBottom: 14,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...STUDIO.webPointer,
  },
  methodRowActive: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.surfaceElevated,
  },
  radio: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 1.5,
    borderColor: STUDIO.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: STUDIO.brand,
  },
  radioDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: STUDIO.brand,
  },
  methodTitle: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
  },
  methodSub: {
    color: STUDIO.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  cardDetailsBox: {
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  fieldLabel: {
    color: STUDIO.textMuted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  fieldMono: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.8,
  },
  cardMetaRow: {
    flexDirection: 'row',
    gap: 32,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: STUDIO.warningSoft,
    borderWidth: 1,
    borderColor: STUDIO.warningBorder,
    borderRadius: STUDIO.radius.md,
    padding: 12,
    marginBottom: 18,
  },
  noticeTxt: {
    color: STUDIO.warning,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  successIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: STUDIO.positiveSoft,
    borderWidth: 1,
    borderColor: STUDIO.positiveBorder,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 16,
  },
  successTitle: {
    color: STUDIO.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  successSub: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
  },
  receiptBox: {
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    borderRadius: STUDIO.radius.md,
    padding: 16,
    marginBottom: 22,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptLabel: {
    color: STUDIO.textMuted,
    fontSize: 13,
  },
  receiptValue: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  receiptMono: {
    color: STUDIO.text,
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});

export default DemoCheckout;
