/**
 * SurveyNameAge.jsx
 * Onboarding Step 1: Name input + smooth wheel age picker
 * Works cleanly on Web (mouse wheel, trackpad, click, keyboard) and Native (touch/momentum).
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  ScrollView,
  Dimensions,
  Animated,
  Keyboard,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSurvey } from '../context/useSurvey';

const { width } = Dimensions.get('window');

const ITEM_HEIGHT = 56;
const VISIBLE_ITEMS = 5;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;

const MIN_AGE = 10;
const MAX_AGE = 100;

const AGES = Array.from(
  { length: MAX_AGE - MIN_AGE + 1 },
  (_, i) => i + MIN_AGE
);

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

function safeHaptic(style = Haptics.ImpactFeedbackStyle.Light) {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(style).catch(() => {});
  }
}

function safeNotify(type) {
  if (Platform.OS !== 'web') {
    Haptics.notificationAsync(type).catch(() => {});
  }
}

/* ─────────────────────────────────────────────
   Animated Age Item (60fps interpolated scale & opacity)
───────────────────────────────────────────── */

const AgeItem = memo(function AgeItem({ item, index, selectedAge, scrollY, onPress }) {
  const isSelected = item === selectedAge;
  const centerOffset = index * ITEM_HEIGHT;

  const opacity = scrollY.interpolate({
    inputRange: [
      centerOffset - ITEM_HEIGHT * 2,
      centerOffset - ITEM_HEIGHT,
      centerOffset,
      centerOffset + ITEM_HEIGHT,
      centerOffset + ITEM_HEIGHT * 2,
    ],
    outputRange: [0.18, 0.5, 1, 0.5, 0.18],
    extrapolate: 'clamp',
  });

  const scale = scrollY.interpolate({
    inputRange: [
      centerOffset - ITEM_HEIGHT * 2,
      centerOffset - ITEM_HEIGHT,
      centerOffset,
      centerOffset + ITEM_HEIGHT,
      centerOffset + ITEM_HEIGHT * 2,
    ],
    outputRange: [0.78, 0.92, 1.18, 0.92, 0.78],
    extrapolate: 'clamp',
  });

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress(item)}
      style={wheel.itemContainer}
    >
      <Animated.Text
        allowFontScaling={false}
        style={[
          wheel.ageText,
          {
            opacity,
            transform: [{ scale }],
            color: isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.75)',
            fontWeight: isSelected ? '900' : '600',
          },
        ]}
      >
        {item}
      </Animated.Text>
    </TouchableOpacity>
  );
});

/* ─────────────────────────────────────────────
   Wheel Picker
───────────────────────────────────────────── */

const WheelPicker = ({ value, onChange }) => {
  const listRef = useRef(null);
  const initialIndex = Math.max(0, Math.min(AGES.length - 1, value - MIN_AGE));
  const scrollY = useRef(new Animated.Value(initialIndex * ITEM_HEIGHT)).current;
  const currentAgeRef = useRef(value);
  const snapTimerRef = useRef(null);
  const isSnappingRef = useRef(false);

  const clampAge = useCallback(
    (age) => Math.min(MAX_AGE, Math.max(MIN_AGE, age)),
    []
  );

  const scrollToAge = useCallback(
    (age, animated = true) => {
      const clamped = clampAge(age);
      const index = clamped - MIN_AGE;
      isSnappingRef.current = animated;
      listRef.current?.scrollToOffset({
        offset: index * ITEM_HEIGHT,
        animated,
      });
      if (animated) {
        setTimeout(() => {
          isSnappingRef.current = false;
        }, 280);
      } else {
        scrollY.setValue(index * ITEM_HEIGHT);
      }
    },
    [clampAge, scrollY]
  );

  // Sync scroll position on mount and if external value changes (e.g. step buttons / AsyncStorage load)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentAgeRef.current !== value) {
        currentAgeRef.current = value;
      }
      scrollToAge(value, false);
    }, 40);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (value !== currentAgeRef.current) {
      currentAgeRef.current = value;
      scrollToAge(value, true);
    }
  }, [value, scrollToAge]);

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    };
  }, []);

  const snapToOffset = useCallback(
    (offsetY) => {
      const index = Math.min(
        AGES.length - 1,
        Math.max(0, Math.round(offsetY / ITEM_HEIGHT))
      );
      const nextAge = MIN_AGE + index;
      if (nextAge !== currentAgeRef.current) {
        currentAgeRef.current = nextAge;
        onChange(nextAge);
        safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
      }
      const targetOffset = index * ITEM_HEIGHT;
      if (Math.abs(offsetY - targetOffset) > 1.5) {
        scrollToAge(nextAge, true);
      }
    },
    [onChange, scrollToAge]
  );

  const handleScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        {
          useNativeDriver: true,
          listener: (e) => {
            const offsetY = e.nativeEvent.contentOffset.y;
            const index = Math.min(
              AGES.length - 1,
              Math.max(0, Math.round(offsetY / ITEM_HEIGHT))
            );
            const liveAge = MIN_AGE + index;
            if (liveAge !== currentAgeRef.current) {
              currentAgeRef.current = liveAge;
              onChange(liveAge);
              safeHaptic(Haptics.ImpactFeedbackStyle.Light);
            }

            // On Web (mouse wheel / trackpad), onMomentumScrollEnd does not fire reliably,
            // so debounce a gentle snap after scrolling stops.
            if (Platform.OS === 'web' && !isSnappingRef.current) {
              if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
              snapTimerRef.current = setTimeout(() => {
                snapToOffset(offsetY);
              }, 120);
            }
          },
        }
      ),
    [onChange, scrollY, snapToOffset]
  );

  const handleScrollEndDrag = useCallback(
    (e) => {
      const velocityY = e.nativeEvent.velocity?.y ?? 0;
      if (Math.abs(velocityY) < 0.05) {
        snapToOffset(e.nativeEvent.contentOffset.y);
      }
    },
    [snapToOffset]
  );

  const handleMomentumEnd = useCallback(
    (e) => {
      snapToOffset(e.nativeEvent.contentOffset.y);
    },
    [snapToOffset]
  );

  const handlePress = useCallback(
    (age) => {
      currentAgeRef.current = age;
      onChange(age);
      safeHaptic(Haptics.ImpactFeedbackStyle.Light);
      scrollToAge(age, true);
    },
    [onChange, scrollToAge]
  );

  const renderItem = useCallback(
    ({ item, index }) => (
      <AgeItem
        item={item}
        index={index}
        selectedAge={value}
        scrollY={scrollY}
        onPress={handlePress}
      />
    ),
    [value, scrollY, handlePress]
  );

  return (
    <View style={wheel.container}>
      {/* Selection Glow */}
      <View pointerEvents="none" style={wheel.selectionBand}>
        <LinearGradient
          colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.03)']}
          style={StyleSheet.absoluteFillObject}
        />
      </View>

      {/* Top Fade */}
      <LinearGradient
        pointerEvents="none"
        colors={['#050505', 'transparent']}
        style={[wheel.fade, wheel.fadeTop]}
      />

      {/* Bottom Fade */}
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', '#050505']}
        style={[wheel.fade, wheel.fadeBottom]}
      />

      <AnimatedFlatList
        ref={listRef}
        data={AGES}
        keyExtractor={(item) => item.toString()}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        snapToInterval={ITEM_HEIGHT}
        snapToAlignment="center"
        decelerationRate="fast"
        bounces={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumEnd}
        contentContainerStyle={{
          paddingVertical: (PICKER_HEIGHT - ITEM_HEIGHT) / 2,
        }}
        getItemLayout={(_, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
      />
    </View>
  );
};

/* ─────────────────────────────────────────────
   Main Component
───────────────────────────────────────────── */

const SurveyNameAge = () => {
  const router = useRouter();
  const { step1Data, setStep1Data, surveyLoading } = useSurvey();

  const [name, setName] = useState(step1Data.name || '');
  const [age, setAge] = useState(Number(step1Data.age) || 18);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const hasEditedRef = useRef(false);

  // Sync once if AsyncStorage finishes loading after initial mount
  useEffect(() => {
    if (!surveyLoading && !hasEditedRef.current) {
      if (step1Data.name) setName(step1Data.name);
      if (step1Data.age) setAge(Number(step1Data.age));
    }
  }, [surveyLoading, step1Data.name, step1Data.age]);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const translateAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(translateAnim, {
        toValue: 0,
        tension: 45,
        friction: 9,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, translateAnim]);

  const handleContinue = useCallback(() => {
    if (Platform.OS !== 'web') Keyboard.dismiss();

    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters)');
      safeNotify(Haptics.NotificationFeedbackType.Error);
      return;
    }

    safeNotify(Haptics.NotificationFeedbackType.Success);

    setStep1Data((prev) => ({
      ...prev,
      name: name.trim(),
      age: Number(age),
    }));

    router.push('/SurveyGender');
  }, [name, age, setStep1Data, router]);

  const handleNameChange = useCallback(
    (text) => {
      hasEditedRef.current = true;
      setName(text);
      if (error) setError('');
    },
    [error]
  );

  const handleAgeChange = useCallback((nextAge) => {
    hasEditedRef.current = true;
    setAge(nextAge);
  }, []);

  const stepAge = useCallback(
    (delta) => {
      hasEditedRef.current = true;
      setAge((prev) => Math.min(MAX_AGE, Math.max(MIN_AGE, prev + delta)));
      safeHaptic(Haptics.ImpactFeedbackStyle.Light);
    },
    []
  );

  const progressWidth = useMemo(() => '25%', []);

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient
        colors={['#000000', '#050505', '#090909']}
        style={StyleSheet.absoluteFillObject}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.content,
              {
                opacity: fadeAnim,
                transform: [{ translateY: translateAnim }],
              },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.stepText}>Step 1 of 4</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: progressWidth }]} />
              </View>
            </View>

            {/* Title */}
            <View style={styles.hero}>
              <Text style={styles.title}>
                {name.trim()
                  ? `Nice to meet you, ${name.trim()}`
                  : 'Tell us about yourself'}
              </Text>
              <Text style={styles.subtitle}>
                We&apos;ll personalize your experience based on your profile.
              </Text>
            </View>

            {/* Name */}
            <View style={styles.section}>
              <Text style={styles.label}>YOUR NAME</Text>
              <TextInput
                value={name}
                onChangeText={handleNameChange}
                placeholder="Enter your first name"
                placeholderTextColor="#666"
                style={[
                  styles.input,
                  focused && styles.inputFocused,
                  error && styles.inputError,
                ]}
                editable
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={handleContinue}
              />
              {!!error && <Text style={styles.errorText}>{error}</Text>}
            </View>

            {/* Age */}
            <View style={styles.section}>
              <View style={styles.ageHeaderRow}>
                <Text style={[styles.label, { marginBottom: 0 }]}>YOUR AGE</Text>
                <View style={styles.ageStepper}>
                  <TouchableOpacity
                    onPress={() => stepAge(-1)}
                    style={styles.stepBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.stepBtnText}>−</Text>
                  </TouchableOpacity>
                  <View style={styles.agePill}>
                    <Text style={styles.agePillText}>{age} yrs</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => stepAge(1)}
                    style={styles.stepBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.stepBtnText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.ageCard}>
                <WheelPicker value={age} onChange={handleAgeChange} />
              </View>
            </View>

            {/* Continue */}
            <View style={styles.footer}>
              <TouchableOpacity
                activeOpacity={0.92}
                style={styles.button}
                onPress={handleContinue}
              >
                <LinearGradient
                  colors={['#FFFFFF', '#F2F2F2']}
                  style={styles.buttonGradient}
                >
                  <Text style={styles.buttonText}>Continue</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default SurveyNameAge;

/* ─────────────────────────────────────────────
   Wheel Styles
───────────────────────────────────────────── */

const wheel = StyleSheet.create({
  container: {
    height: PICKER_HEIGHT,
    overflow: 'hidden',
    position: 'relative',
  },
  itemContainer: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ageText: {
    fontSize: 32,
    letterSpacing: -1,
    ...(Platform.OS === 'web' ? { userSelect: 'none', cursor: 'pointer' } : {}),
  },
  selectionBand: {
    position: 'absolute',
    top: PICKER_HEIGHT / 2 - ITEM_HEIGHT / 2,
    left: 12,
    right: 12,
    height: ITEM_HEIGHT,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    zIndex: 10,
    overflow: 'hidden',
  },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 76,
    zIndex: 20,
  },
  fadeTop: {
    top: 0,
  },
  fadeBottom: {
    bottom: 0,
  },
});

/* ─────────────────────────────────────────────
   Main Styles
───────────────────────────────────────────── */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
  },
  header: {
    marginBottom: 32,
  },
  stepText: {
    color: '#777',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 12,
    letterSpacing: 0.3,
  },
  progressTrack: {
    width: Math.min(width * 0.34, 160),
    height: 5,
    backgroundColor: '#151515',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
  },
  hero: {
    marginBottom: 28,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 36,
    lineHeight: 42,
    fontWeight: '900',
    letterSpacing: -1.2,
    marginBottom: 10,
  },
  subtitle: {
    color: '#8E8E93',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  },
  section: {
    marginBottom: 26,
  },
  label: {
    color: '#7A7A7A',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 12,
    letterSpacing: 1.5,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 17,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}),
  },
  inputFocused: {
    borderColor: 'rgba(255,255,255,0.45)',
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  inputError: {
    borderColor: '#FF453A',
  },
  errorText: {
    color: '#FF453A',
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  ageHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  ageStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  agePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  agePillText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  ageCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  footer: {
    marginTop: 'auto',
    paddingTop: 8,
  },
  button: {
    borderRadius: 20,
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  buttonGradient: {
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: 'center',
  },
  buttonText: {
    color: '#000000',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
