import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useSurvey } from '../context/useSurvey';
import { useAuth } from '../context/AuthContext';
import { STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  FeedbackState,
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

const problemOptions = [
  { id: 'none', title: 'No Problem', icon: 'checkmark-circle-outline' },
  { id: 'fall', title: 'Hair Fall', icon: 'leaf-outline' },
  { id: 'dandruff', title: 'Dandruff', icon: 'snow-outline' },
  { id: 'thinning', title: 'Hair Thinning', icon: 'trending-down-outline' },
  { id: 'receding', title: 'Receding Hairline', icon: 'return-up-back-outline' },
  { id: 'density', title: 'Low Density', icon: 'grid-outline' },
];

const durationOptions = [
  { id: 'new', title: 'Just Started (< 1 Mo)', icon: 'time-outline' },
  { id: 'short', title: '1 - 3 Months', icon: 'hourglass-outline' },
  { id: 'medium', title: '3 - 6 Months', icon: 'calendar-outline' },
  { id: 'long', title: '6+ Months', icon: 'calendar-clear-outline' },
];

const Profile = () => {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;

  const { step1Data, setStep1Data, step3Data, updateStep3, step4Data, setStep4Data, resetSurvey } =
    useSurvey();
  const { user, isOfflineGuest, logout } = useAuth();

  const [redirectTimer, setRedirectTimer] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const [weightUnit, setWeightUnit] = useState('kg');
  const [heightUnit, setHeightUnit] = useState('cm');

  const [editData, setEditData] = useState({
    name: '',
    age: '',
    gender: 'Male',
    weight: '',
    heightCm: '',
    heightFt: '',
    heightIn: '',
    hairProblem: '',
    problemDuration: '',
  });

  const primaryProblem = step4Data.hairProblem || step4Data.hairProblems?.[0] || '';
  const hasData = Boolean(step1Data.name || primaryProblem);

  useEffect(() => {
    if (!hasData) {
      const timer = setTimeout(() => router.replace('/SurveyNameAge'), 3000);
      setRedirectTimer(timer);
      return () => clearTimeout(timer);
    }
  }, [hasData, router]);

  const handleLogout = async () => {
    await logout();
    router.replace('/');
  };

  const handleResetSurvey = async () => {
    await resetSurvey();
    router.replace('/SurveyNameAge');
  };

  const kgToLb = (kg) => (kg ? (parseFloat(kg) * 2.20462).toFixed(1) : '');
  const lbToKg = (lb) => (lb ? (parseFloat(lb) / 2.20462).toFixed(1) : '');

  const cmToFtIn = (cm) => {
    if (!cm) return { ft: '', in: '' };
    const totalInches = parseFloat(cm) / 2.54;
    const ft = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return { ft: String(ft), in: String(inches) };
  };

  const ftInToCm = (ft, inches) => {
    if (!ft) return '';
    return (parseFloat(ft) * 12 + parseFloat(inches || 0)) * 2.54;
  };

  const getProblemTitle = (id) => problemOptions.find((opt) => opt.id === id)?.title || 'Not set';
  const getDurationTitle = (id) => durationOptions.find((opt) => opt.id === id)?.title || 'Not set';
  const txt = (val) => (val ? String(val) : 'Not set');

  const handleEdit = () => {
    setWeightUnit('kg');
    setHeightUnit('cm');
    const normalizedGender = step1Data.gender?.toLowerCase() === 'female' ? 'Female' : 'Male';
    setEditData({
      name: step1Data.name || '',
      age: step1Data.age ? String(step1Data.age) : '',
      gender: normalizedGender,
      weight: step3Data.weightKg ? String(step3Data.weightKg) : '',
      heightCm: step3Data.heightCm ? String(step3Data.heightCm) : '',
      heightFt: '',
      heightIn: '',
      hairProblem: primaryProblem,
      problemDuration: step4Data.problemDuration || '',
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    if (editData.name.trim().length < 2) {
      showAlert('Invalid Name', 'Please enter a name with at least 2 characters.');
      return;
    }

    const ageNum = parseInt(editData.age, 10);
    if (isNaN(ageNum) || ageNum < 10 || ageNum > 120) {
      showAlert('Invalid Age', 'Please enter a valid age between 10 and 120.');
      return;
    }

    let finalWeightKg = parseFloat(editData.weight);
    if (isNaN(finalWeightKg) || finalWeightKg <= 0) {
      showAlert('Invalid Weight', 'Please enter a valid weight.');
      return;
    }
    if (weightUnit === 'lb') {
      finalWeightKg = parseFloat(lbToKg(finalWeightKg));
    }

    let finalHeightCm;
    if (heightUnit === 'cm') {
      finalHeightCm = parseFloat(editData.heightCm);
      if (isNaN(finalHeightCm) || finalHeightCm <= 0) {
        showAlert('Invalid Height', 'Please enter a valid height in cm.');
        return;
      }
    } else {
      const ftNum = parseFloat(editData.heightFt);
      const inNum = parseFloat(editData.heightIn) || 0;
      if (isNaN(ftNum) || ftNum < 0 || inNum < 0 || inNum > 11) {
        showAlert('Invalid Height', 'Please enter valid feet (0-8) and inches (0-11).');
        return;
      }
      finalHeightCm = ftInToCm(ftNum, inNum);
    }

    setStep1Data({
      name: editData.name.trim(),
      age: ageNum,
      gender: editData.gender.toLowerCase(),
    });

    updateStep3(Math.round(finalWeightKg), Math.round(finalHeightCm));

    setStep4Data((prev) => ({
      ...prev,
      hairProblem: editData.hairProblem,
      hairProblems: editData.hairProblem ? [editData.hairProblem] : [],
      problemDuration: editData.problemDuration,
    }));

    setIsEditing(false);
  };

  const handleCancel = () => setIsEditing(false);

  return (
    <AppShell activeTab="profile">
      {!hasData ? (
        <FeedbackState
          icon="person-outline"
          title="No Profile Data Found"
          message="Complete your onboarding survey to configure your personalized protocol."
          actionLabel="Start Survey Now"
          onAction={() => {
            if (redirectTimer) clearTimeout(redirectTimer);
            router.replace('/SurveyNameAge');
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollOuter, isDesktop && styles.scrollOuterDesktop]}
        >
          <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <SectionLabel>Settings & Details</SectionLabel>
                <Text style={styles.title}>User Profile</Text>
                <Text style={styles.subtitle}>
                  Manage personal metrics, hair concerns, and workspace session.
                </Text>
              </View>

              {isEditing ? (
                <View style={styles.headerActions}>
                  <StudioButton label="Cancel" variant="secondary" onPress={handleCancel} />
                  <StudioButton label="Save" onPress={handleSave} />
                </View>
              ) : (
                <StudioButton
                  label="Edit"
                  variant="secondary"
                  icon="create-outline"
                  iconPosition="left"
                  onPress={handleEdit}
                />
              )}
            </View>

            {/* Two-column layout on desktop */}
            <View style={[styles.grid, isDesktop ? styles.row : styles.col]}>
              {/* Left Column */}
              <View style={[styles.column, isDesktop && { flex: 1 }]}>
                <Card style={styles.card}>
                  <SectionLabel style={{ marginBottom: 14 }}>Personal Info</SectionLabel>

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>Name</Text>
                    {isEditing ? (
                      <TextInput
                        style={styles.input}
                        value={editData.name}
                        onChangeText={(text) => setEditData((prev) => ({ ...prev, name: text }))}
                        placeholder="Enter name"
                        placeholderTextColor={STUDIO.textMuted}
                      />
                    ) : (
                      <Text style={styles.value}>{txt(step1Data.name)}</Text>
                    )}
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>Age</Text>
                    {isEditing ? (
                      <TextInput
                        style={[styles.input, { minWidth: 84 }]}
                        value={editData.age}
                        onChangeText={(text) =>
                          setEditData((prev) => ({ ...prev, age: text.replace(/[^0-9]/g, '') }))
                        }
                        keyboardType="number-pad"
                        placeholder="Age"
                        placeholderTextColor={STUDIO.textMuted}
                        maxLength={3}
                      />
                    ) : (
                      <Text style={[styles.value, STUDIO.tabular]}>{txt(step1Data.age)}</Text>
                    )}
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>Gender</Text>
                    {isEditing ? (
                      <View style={styles.segmented}>
                        <TouchableOpacity
                          style={[
                            styles.segBtn,
                            editData.gender === 'Male' && styles.segBtnActive,
                          ]}
                          onPress={() => setEditData((prev) => ({ ...prev, gender: 'Male' }))}
                        >
                          <Text
                            style={[
                              styles.segTxt,
                              editData.gender === 'Male' && styles.segTxtActive,
                            ]}
                          >
                            Male
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.segBtn,
                            editData.gender === 'Female' && styles.segBtnActive,
                          ]}
                          onPress={() => setEditData((prev) => ({ ...prev, gender: 'Female' }))}
                        >
                          <Text
                            style={[
                              styles.segTxt,
                              editData.gender === 'Female' && styles.segTxtActive,
                            ]}
                          >
                            Female
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text style={styles.value}>
                        {step1Data.gender
                          ? step1Data.gender.charAt(0).toUpperCase() + step1Data.gender.slice(1)
                          : 'Not set'}
                      </Text>
                    )}
                  </View>
                </Card>

                <Card style={styles.card}>
                  <SectionLabel style={{ marginBottom: 14 }}>Body Metrics</SectionLabel>

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>Weight</Text>
                    <View style={styles.inputGroup}>
                      {isEditing ? (
                        <>
                          <TextInput
                            style={[styles.input, { minWidth: 76 }]}
                            value={editData.weight}
                            onChangeText={(text) =>
                              setEditData((prev) => ({
                                ...prev,
                                weight: text.replace(/[^0-9.]/g, ''),
                              }))
                            }
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={STUDIO.textMuted}
                          />
                          <View style={styles.segmentedSmall}>
                            <TouchableOpacity
                              style={[
                                styles.segSmallBtn,
                                weightUnit === 'kg' && styles.segBtnActive,
                              ]}
                              onPress={() => {
                                if (weightUnit === 'lb' && editData.weight) {
                                  setEditData((prev) => ({
                                    ...prev,
                                    weight: lbToKg(prev.weight),
                                  }));
                                }
                                setWeightUnit('kg');
                              }}
                            >
                              <Text
                                style={[
                                  styles.segSmallTxt,
                                  weightUnit === 'kg' && styles.segTxtActive,
                                ]}
                              >
                                kg
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.segSmallBtn,
                                weightUnit === 'lb' && styles.segBtnActive,
                              ]}
                              onPress={() => {
                                if (weightUnit === 'kg' && editData.weight) {
                                  setEditData((prev) => ({
                                    ...prev,
                                    weight: kgToLb(prev.weight),
                                  }));
                                }
                                setWeightUnit('lb');
                              }}
                            >
                              <Text
                                style={[
                                  styles.segSmallTxt,
                                  weightUnit === 'lb' && styles.segTxtActive,
                                ]}
                              >
                                lb
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </>
                      ) : (
                        <Text style={[styles.value, STUDIO.tabular]}>
                          {step3Data.weightKg ? `${step3Data.weightKg} kg` : 'Not set'}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>Height</Text>
                    <View style={styles.inputGroup}>
                      {isEditing ? (
                        <>
                          {heightUnit === 'cm' ? (
                            <TextInput
                              style={[styles.input, { minWidth: 76 }]}
                              value={editData.heightCm}
                              onChangeText={(text) =>
                                setEditData((prev) => ({
                                  ...prev,
                                  heightCm: text.replace(/[^0-9.]/g, ''),
                                }))
                              }
                              keyboardType="decimal-pad"
                              placeholder="0"
                              placeholderTextColor={STUDIO.textMuted}
                            />
                          ) : (
                            <View style={styles.ftInRow}>
                              <TextInput
                                style={[styles.input, { minWidth: 44, textAlign: 'center' }]}
                                value={editData.heightFt}
                                onChangeText={(text) =>
                                  setEditData((prev) => ({
                                    ...prev,
                                    heightFt: text.replace(/[^0-9]/g, ''),
                                  }))
                                }
                                keyboardType="number-pad"
                                placeholder="ft"
                                placeholderTextColor={STUDIO.textMuted}
                                maxLength={1}
                              />
                              <Text style={styles.ftSep}>&apos;</Text>
                              <TextInput
                                style={[styles.input, { minWidth: 44, textAlign: 'center' }]}
                                value={editData.heightIn}
                                onChangeText={(text) =>
                                  setEditData((prev) => ({
                                    ...prev,
                                    heightIn: text.replace(/[^0-9]/g, ''),
                                  }))
                                }
                                keyboardType="number-pad"
                                placeholder="in"
                                placeholderTextColor={STUDIO.textMuted}
                                maxLength={2}
                              />
                              <Text style={styles.ftSep}>&quot;</Text>
                            </View>
                          )}
                          <View style={styles.segmentedSmall}>
                            <TouchableOpacity
                              style={[
                                styles.segSmallBtn,
                                heightUnit === 'cm' && styles.segBtnActive,
                              ]}
                              onPress={() => {
                                if (heightUnit === 'ft') {
                                  const cm = ftInToCm(editData.heightFt, editData.heightIn);
                                  setEditData((prev) => ({
                                    ...prev,
                                    heightCm: String(Math.round(cm)),
                                  }));
                                }
                                setHeightUnit('cm');
                              }}
                            >
                              <Text
                                style={[
                                  styles.segSmallTxt,
                                  heightUnit === 'cm' && styles.segTxtActive,
                                ]}
                              >
                                cm
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.segSmallBtn,
                                heightUnit === 'ft' && styles.segBtnActive,
                              ]}
                              onPress={() => {
                                if (heightUnit === 'cm' && editData.heightCm) {
                                  const ftIn = cmToFtIn(editData.heightCm);
                                  setEditData((prev) => ({
                                    ...prev,
                                    heightFt: ftIn.ft,
                                    heightIn: ftIn.in,
                                  }));
                                }
                                setHeightUnit('ft');
                              }}
                            >
                              <Text
                                style={[
                                  styles.segSmallTxt,
                                  heightUnit === 'ft' && styles.segTxtActive,
                                ]}
                              >
                                ft
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </>
                      ) : (
                        <Text style={[styles.value, STUDIO.tabular]}>
                          {step3Data.heightCm ? `${step3Data.heightCm} cm` : 'Not set'}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>BMI</Text>
                    {isEditing ? (
                      <Text style={styles.mutedNote}>Recalculated on save</Text>
                    ) : (
                      <Badge label={step3Data.bmi ? String(step3Data.bmi) : 'N/A'} tone="brand" />
                    )}
                  </View>
                </Card>
              </View>

              {/* Right Column */}
              <View style={[styles.column, isDesktop && { flex: 1 }]}>
                <Card style={styles.card}>
                  <SectionLabel style={{ marginBottom: 14 }}>Hair Profile</SectionLabel>

                  <Text style={[styles.label, { marginBottom: 10 }]}>Primary Concern</Text>
                  {isEditing ? (
                    <View style={styles.optionsGrid}>
                      {problemOptions.map((opt) => {
                        const active = editData.hairProblem === opt.id;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            style={[styles.optionChip, active && styles.optionChipActive]}
                            onPress={() => setEditData((prev) => ({ ...prev, hairProblem: opt.id }))}
                          >
                            <Ionicons
                              name={opt.icon}
                              size={15}
                              color={active ? STUDIO.brand : STUDIO.textMuted}
                            />
                            <Text style={[styles.optionTxt, active && styles.optionTxtActive]}>
                              {opt.title}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={[styles.value, { textAlign: 'left' }]}>
                      {getProblemTitle(primaryProblem)}
                    </Text>
                  )}

                  <View style={styles.divider} />

                  <Text style={[styles.label, { marginBottom: 10 }]}>Observed Duration</Text>
                  {isEditing ? (
                    <View style={styles.optionsGrid}>
                      {durationOptions.map((opt) => {
                        const active = editData.problemDuration === opt.id;
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            style={[styles.optionChip, active && styles.optionChipActive]}
                            onPress={() =>
                              setEditData((prev) => ({ ...prev, problemDuration: opt.id }))
                            }
                          >
                            <Ionicons
                              name={opt.icon}
                              size={15}
                              color={active ? STUDIO.brand : STUDIO.textMuted}
                            />
                            <Text style={[styles.optionTxt, active && styles.optionTxtActive]}>
                              {opt.title}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={[styles.value, { textAlign: 'left' }]}>
                      {getDurationTitle(step4Data.problemDuration)}
                    </Text>
                  )}
                </Card>

                <Card style={styles.card}>
                  <SectionLabel style={{ marginBottom: 14 }}>Account & Session</SectionLabel>

                  <View style={styles.fieldRow}>
                    <Text style={styles.label}>Workspace Mode</Text>
                    <Badge
                      label={isOfflineGuest ? 'Offline Guest' : user?.email || 'Local Profile'}
                      tone={isOfflineGuest ? 'neutral' : 'positive'}
                    />
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.accountActions}>
                    <StudioButton
                      label="Retake Survey"
                      variant="secondary"
                      icon="refresh-outline"
                      iconPosition="left"
                      onPress={handleResetSurvey}
                      style={{ flex: 1 }}
                    />
                    <StudioButton
                      label="Sign Out"
                      variant="danger"
                      icon="log-out-outline"
                      iconPosition="left"
                      onPress={handleLogout}
                      style={{ flex: 1 }}
                    />
                  </View>
                </Card>
              </View>
            </View>
          </View>
        </ScrollView>
      )}
    </AppShell>
  );
};

const styles = StyleSheet.create({
  scrollOuter: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
  },
  scrollOuterDesktop: {
    paddingHorizontal: 32,
    paddingTop: 28,
    paddingBottom: 56,
  },
  container: {
    width: '100%',
    maxWidth: STUDIO.layout.maxContentWidth,
    alignSelf: 'center',
    gap: 20,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 14,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  title: {
    color: STUDIO.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.7,
    marginTop: 4,
  },
  subtitle: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    marginTop: 4,
    lineHeight: 19,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },

  grid: {
    gap: 16,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { flexDirection: 'column' },
  column: {
    gap: 16,
  },

  card: {
    padding: 20,
  },
  fieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    minHeight: 34,
  },
  label: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    fontWeight: '500',
  },
  value: {
    color: STUDIO.text,
    fontSize: 14.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  mutedNote: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
  },
  divider: {
    height: 1,
    backgroundColor: STUDIO.borderSubtle,
    marginVertical: 14,
  },

  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    color: STUDIO.text,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: STUDIO.radius.sm,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    textAlign: 'right',
    minWidth: 120,
    ...STUDIO.webOutlineNone,
  },
  ftInRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ftSep: {
    color: STUDIO.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },

  segmented: {
    flexDirection: 'row',
    backgroundColor: STUDIO.surfaceInset,
    borderRadius: STUDIO.radius.sm,
    padding: 3,
    borderWidth: 1,
    borderColor: STUDIO.border,
  },
  segBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: STUDIO.radius.xs,
    ...STUDIO.webPointer,
  },
  segBtnActive: {
    backgroundColor: STUDIO.surfaceElevated,
  },
  segTxt: {
    color: STUDIO.textMuted,
    fontSize: 12.5,
    fontWeight: '600',
  },
  segTxtActive: {
    color: STUDIO.text,
  },

  segmentedSmall: {
    flexDirection: 'row',
    backgroundColor: STUDIO.surfaceInset,
    borderRadius: STUDIO.radius.sm,
    padding: 2,
    borderWidth: 1,
    borderColor: STUDIO.border,
  },
  segSmallBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: STUDIO.radius.xs,
    ...STUDIO.webPointer,
  },
  segSmallTxt: {
    color: STUDIO.textMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },

  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    width: '48.2%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
    ...STUDIO.webPointer,
  },
  optionChipActive: {
    borderColor: STUDIO.brandBorder,
    backgroundColor: STUDIO.surfaceElevated,
  },
  optionTxt: {
    color: STUDIO.textSecondary,
    fontSize: 12.5,
    fontWeight: '500',
    flex: 1,
  },
  optionTxtActive: {
    color: STUDIO.text,
    fontWeight: '600',
  },

  accountActions: {
    flexDirection: 'row',
    gap: 10,
  },
});

export default Profile;
