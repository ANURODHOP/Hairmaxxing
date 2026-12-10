import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { SurveyProvider } from '../src/context/useSurvey';
import { AuthProvider } from '../src/context/AuthContext';

export default function RootLayout() {
  useEffect(() => {
    if (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      window.location.protocol !== 'file:' &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <AuthProvider>
      <SurveyProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="SurveyNameAge" />
          <Stack.Screen name="SurveyGender" />
          <Stack.Screen name="surveyWeightHeight" />
          <Stack.Screen name="SurveyPhotos" />
          <Stack.Screen name="Profile" />
          <Stack.Screen name="AuthScreen" />
          <Stack.Screen name="Analyze" />
          <Stack.Screen name="Dashboard" />
          <Stack.Screen name="DemoCheckout" />
          <Stack.Screen name="Terms" />
          <Stack.Screen name="day" />
          <Stack.Screen name="month" />
          <Stack.Screen name="DailyTask" />
          <Stack.Screen name="WeeklySnapshot" />
          <Stack.Screen name="potential" />
          <Stack.Screen name="streak" />
        </Stack>
      </SurveyProvider>
    </AuthProvider>
  );
}
