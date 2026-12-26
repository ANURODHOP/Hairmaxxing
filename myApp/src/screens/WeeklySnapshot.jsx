import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';

import { auth, db } from '../config/firebase';
import { generateWeeklySnapshot } from '../components/callables';
import { FONTS, STUDIO } from '../theme/tokens';
import AppShell from '../components/AppShell';
import {
  Badge,
  Card,
  FeedbackState,
  SectionLabel,
} from '../components/ui/Primitives';

const SECTION_META = {
  snapshot: { label: "This Week's Hair Snapshot", icon: 'scan-outline' },
  review: { label: 'Your Week in Review', icon: 'list-outline' },
  built: { label: 'What This Week Built', icon: 'git-merge-outline' },
  potential: { label: 'Current Potential', icon: 'trending-up-outline' },
  motivation: { label: 'Adherence Note', icon: 'ribbon-outline' },
  closing: { label: 'Looking Ahead', icon: 'compass-outline' },
};

const parseSnapshotText = (text) => {
  if (!text) return [];

  const sections = [
    { key: 'snapshot', title: "🪞 THIS WEEK'S HAIR SNAPSHOT" },
    { key: 'review', title: '📋 YOUR WEEK IN REVIEW' },
    { key: 'built', title: '🔗 WHAT THIS WEEK BUILT' },
    { key: 'potential', title: '💡 YOUR CURRENT POTENTIAL' },
    { key: 'motivation', title: '🌟 MOTIVATION MOMENT' },
    { key: 'closing', title: '🌱 ONE OPTIMISTIC CLOSING LINE' },
  ];

  const splitRegex = /###\s*🪞.*|###\s*📋.*|###\s*🔗.*|###\s*💡.*|###\s*🌟.*|###\s*🌱.*/g;
  const parts = text.split(splitRegex).filter((part) => part.trim().length > 0);
  const foundHeaders = text.match(splitRegex) || [];

  return sections
    .map((sec) => {
      const foundIdx = foundHeaders.findIndex((h) => h.includes(sec.title.substring(2)));
      const content = foundIdx !== -1 && parts[foundIdx] ? parts[foundIdx].trim() : '';
      const meta = SECTION_META[sec.key];
      return {
        id: sec.key,
        title: meta ? meta.label : sec.title.replace(/^[^\w]+/, ''),
        icon: meta ? meta.icon : 'document-text-outline',
        content,
      };
    })
    .filter((sec) => sec.content.length > 0);
};

const SkeletonCard = () => (
  <Card style={styles.card}>
    <View style={styles.skeletonHeader} />
    <View style={styles.skeletonLine} />
    <View style={[styles.skeletonLine, { width: '78%' }]} />
    <View style={[styles.skeletonLine, { width: '62%' }]} />
  </Card>
);

export default function WeeklySnapshotScreen() {
  const params = useLocalSearchParams();
  const weekEndDay = params.weekEndDay || '7';
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= STUDIO.layout.desktopBreakpoint;
  const isTiny = width < STUDIO.layout.compactBreakpoint;

  const [isLoading, setIsLoading] = useState(true);
  const [sections, setSections] = useState([]);
  const [error, setError] = useState(null);

  const fetchSnapshot = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      let rawText = '';
      if (auth.currentUser) {
        try {
          const docRef = doc(db, 'users', auth.currentUser.uid, 'weeklySnapshots', `week_${weekEndDay}`);
          const snap = await getDoc(docRef);
          if (snap.exists() && snap.data().snapshotText) {
            rawText = snap.data().snapshotText;
          }
        } catch {
          // Offline fallback below
        }
      }

      if (!rawText) {
        const res = await generateWeeklySnapshot({ weekEndDay: Number(weekEndDay) });
        rawText = res.data.text;
      }

      setSections(parseSnapshotText(rawText));
    } catch (e) {
      console.error('Snapshot fetch error:', e);
      setError('Could not load your weekly review right now.');
    } finally {
      setIsLoading(false);
    }
  }, [weekEndDay]);

  useEffect(() => {
    fetchSnapshot();
  }, [fetchSnapshot]);

  const renderSectionContent = (id, content) => {
    if (!content) return null;

    if (id === 'review') {
      const lines = content.split('\n').filter((l) => l.trim().length > 0);
      return (
        <View style={{ gap: 9 }}>
          {lines.map((line, idx) => {
            let tone = 'neutral';
            let icon = 'ellipse-outline';
            let iconColor = STUDIO.textMuted;

            if (line.includes('✅')) {
              tone = 'positive';
              icon = 'checkmark-circle';
              iconColor = STUDIO.positive;
            } else if (line.includes('⚠️')) {
              tone = 'warning';
              icon = 'alert-circle';
              iconColor = STUDIO.warning;
            } else if (line.includes('❌')) {
              tone = 'danger';
              icon = 'close-circle';
              iconColor = STUDIO.danger;
            }

            const cleanLine = line
              .replace(/^(✅|⚠️|❌)\s*/, '')
              .replace(/^[-*•]\s*/, '')
              .replace(/\s*->\s*/g, ' → ');
            const match = cleanLine.match(/\*\*(.*?)\*\*[\s—]*(.*)/);

            return (
              <View
                key={idx}
                style={[
                  styles.reviewRow,
                  tone === 'positive' && styles.reviewRowPositive,
                  tone === 'warning' && styles.reviewRowWarning,
                  tone === 'danger' && styles.reviewRowDanger,
                ]}
              >
                {tone === 'neutral' ? (
                  <View style={styles.neutralDot} />
                ) : (
                  <Ionicons name={icon} size={17} color={iconColor} style={{ marginTop: 1 }} />
                )}
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  {match ? (
                    <>
                      <Text style={styles.reviewTitle}>{match[1].trim()}</Text>
                      {match[2].trim() ? <Text style={styles.reviewDesc}>{match[2].trim()}</Text> : null}
                    </>
                  ) : (
                    <Text style={styles.reviewDesc}>{cleanLine}</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      );
    }

    if (id === 'snapshot') {
      const bullets = content.split('\n').filter((l) => l.trim().length > 0);
      return (
        <View style={{ gap: 10 }}>
          {bullets.map((b, idx) => {
            const cleanLine = b.replace(/^[✦\-*•]\s*/, '').replace(/\s*->\s*/g, ' → ');
            const match = cleanLine.match(/\*\*(.*?)\*\*[\s—]*(.*)/);
            return (
              <View key={idx} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>
                  {match ? (
                    <>
                      <Text style={{ fontWeight: '600', color: STUDIO.text }}>{match[1].trim()}</Text>
                      {match[2].trim() ? ` ${match[2].trim()}` : ''}
                    </>
                  ) : (
                    cleanLine
                  )}
                </Text>
              </View>
            );
          })}
        </View>
      );
    }

    if (id === 'closing') {
      return <Text style={styles.closingQuote}>{content}</Text>;
    }

    return <Text style={styles.paragraph}>{content}</Text>;
  };

  return (
    <AppShell activeTab="journey" hideMobileNav>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollOuter,
          isTiny && styles.scrollOuterTiny,
          isDesktop && styles.scrollOuterDesktop,
        ]}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
              <Ionicons name="arrow-back" size={18} color={STUDIO.text} />
            </TouchableOpacity>
            <View style={{ flex: 1, minWidth: 0 }}>
              <SectionLabel>Editorial Report</SectionLabel>
              <Text style={styles.title}>Week {Math.ceil(Number(weekEndDay) / 7)} Review</Text>
            </View>
            <Badge label={`Day ${weekEndDay}`} tone="brand" />
          </View>

          {isLoading ? (
            <View style={{ gap: 14 }}>
              {[0, 1, 2].map((i) => (
                <SkeletonCard key={i} />
              ))}
              <View style={styles.loadingNote}>
                <ActivityIndicator size="small" color={STUDIO.brand} />
                <Text style={styles.loadingTxt}>Compiling your weekly report…</Text>
              </View>
            </View>
          ) : error ? (
            <FeedbackState
              icon="alert-circle-outline"
              tone="danger"
              title="Report Unavailable"
              message={error}
              actionLabel="Try Again"
              onAction={fetchSnapshot}
              secondaryLabel="Go Back"
              onSecondary={() => router.back()}
            />
          ) : (
            <View style={{ gap: 14 }}>
              {sections.map((section) => {
                const isClosing = section.id === 'closing';
                return (
                  <Card
                    key={section.id}
                    variant={isClosing ? 'cream' : 'default'}
                    style={styles.card}
                  >
                    <View style={styles.cardHeader}>
                      <Ionicons
                        name={section.icon}
                        size={16}
                        color={isClosing ? STUDIO.brandDeep : STUDIO.brandBright}
                      />
                      <SectionLabel
                        onCream={isClosing}
                        style={!isClosing ? { color: STUDIO.brandBright } : undefined}
                      >
                        {section.title}
                      </SectionLabel>
                    </View>
                    {renderSectionContent(section.id, section.content)}
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scrollOuter: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 44,
  },
  scrollOuterTiny: {
    paddingHorizontal: 12,
    paddingTop: 14,
  },
  scrollOuterDesktop: {
    paddingHorizontal: 36,
    paddingTop: 28,
    paddingBottom: 60,
  },
  container: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    gap: 18,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: STUDIO.borderSubtle,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surface,
    borderWidth: 1,
    borderColor: STUDIO.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...STUDIO.webPointer,
  },
  title: {
    color: STUDIO.text,
    fontFamily: FONTS.serif,
    fontSize: 26,
    fontWeight: '500',
    marginTop: 1,
  },

  card: {
    padding: 20,
    gap: 13,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  paragraph: {
    color: STUDIO.textSecondary,
    fontSize: 14.5,
    lineHeight: 23,
  },
  closingQuote: {
    color: STUDIO.inkOnCream,
    fontFamily: FONTS.serif,
    fontSize: 19,
    lineHeight: 27,
    fontStyle: 'italic',
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: STUDIO.brand,
    marginTop: 8,
  },
  bulletText: {
    color: STUDIO.textSecondary,
    fontSize: 14,
    lineHeight: 22,
    flex: 1,
  },

  reviewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: STUDIO.radius.md,
    backgroundColor: STUDIO.surfaceInset,
    borderWidth: 1,
    borderColor: STUDIO.border,
  },
  reviewRowPositive: {
    backgroundColor: STUDIO.positiveSoft,
    borderColor: STUDIO.positiveBorder,
  },
  reviewRowWarning: {
    backgroundColor: STUDIO.warningSoft,
    borderColor: STUDIO.warningBorder,
  },
  reviewRowDanger: {
    backgroundColor: STUDIO.dangerSoft,
    borderColor: STUDIO.dangerBorder,
  },
  neutralDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: STUDIO.brand,
    marginTop: 7,
  },
  reviewTitle: {
    color: STUDIO.text,
    fontSize: 13.5,
    fontWeight: '600',
  },
  reviewDesc: {
    color: STUDIO.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
  },

  skeletonHeader: {
    width: '38%',
    height: 12,
    backgroundColor: STUDIO.surfaceElevated,
    borderRadius: 4,
  },
  skeletonLine: {
    width: '100%',
    height: 10,
    backgroundColor: STUDIO.surfaceInset,
    borderRadius: 4,
  },
  loadingNote: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingTxt: {
    color: STUDIO.textSecondary,
    fontSize: 13,
  },
});
