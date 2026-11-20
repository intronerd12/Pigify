import './polyfillInteractionManager';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';

if (typeof globalThis !== 'undefined') {
  globalThis.useMemo = globalThis.useMemo || useMemo;
  globalThis.useState = globalThis.useState || useState;
  globalThis.useEffect = globalThis.useEffect || useEffect;
  globalThis.useCallback = globalThis.useCallback || useCallback;
  globalThis.useRef = globalThis.useRef || useRef;
}
import {
  NavigationContainer,
  DefaultTheme as NavigationDefaultTheme,
  DarkTheme as NavigationDarkTheme,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { Provider as PaperProvider } from 'react-native-paper';
import { Alert, View, StyleSheet, TouchableOpacity, ActivityIndicator, Platform, LogBox } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';

LogBox.ignoreLogs([
  "Passing an object as the argument to 'navigate' is deprecated. Use 'navigate(name, params, options)' instead.",
  /Passing an object as the argument to 'navigate' is deprecated/,
  "InteractionManager has been deprecated and will be removed in a future release. Please refactor long tasks into smaller ones, and use 'requestIdleCallback' instead.",
  /InteractionManager has been deprecated/,
  "The <CameraView> component does not support children. This may lead to inconsistent behaviour or crashes. If you want to render content on top of the Camera, consider using absolute positioning.",
  /The <CameraView> component does not support children/,
  "props.pointerEvents is deprecated. Use style.pointerEvents",
  /props\.pointerEvents is deprecated/,
  "Animated: `useNativeDriver` is not supported because the native animated module is missing. Falling back to JS-based animation.",
  /Animated: `useNativeDriver` is not supported/,
]);

// Cleanly silence React Native Web internal framework deprecation warnings in web console
if (Platform.OS === 'web' && typeof console !== 'undefined') {
  const origWarn = console.warn;
  console.warn = (...args) => {
    const msg = typeof args[0] === 'string' ? args[0] : '';
    if (
      msg.includes('props.pointerEvents is deprecated') ||
      msg.includes('useNativeDriver is not supported')
    ) {
      return;
    }
    origWarn.apply(console, args);
  };
}

import { clearEnvironmentCaches } from './services/EnvironmentService';
import { getUserNamespace, sanitizeForKey } from './services/storageScope';
import { getSessionStatus } from './services/api';
import { signOutSupabase } from './services/supabaseAuth';
import ErrorBoundary from './components/ErrorBoundary';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { RoleProvider } from './context/RoleContext';

// Direct static screen imports: enables instant zero-latency page transitions without Suspense waterfall
import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import ScanScreen from './screens/ScanScreen';
import SortingGradingScreen from './screens/SortingGradingScreen';
import ChatbotScreen from './screens/ChatbotScreen';
import UserScreen from './screens/UserScreen';

// Secondary Stacks
import GuideScreen from './screens/GuideScreen';
import WeatherScreen from './screens/WeatherScreen';
import MappingEnvironmentScreen from './screens/MappingEnvironmentScreen';
import SurveillanceHubScreen from './screens/SurveillanceHubScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import CommunityForumScreen from './screens/CommunityForumScreen';

// Prevent splash flicker before auth state is read
SplashScreen.preventAutoHideAsync().catch(() => { });

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const NAV_THEME = {
  active: '#1B5E20',
  inactive: '#64748B',
  barBg: 'rgba(255, 255, 255, 0.98)',
  centerBtn: '#1B5E20',
  centerBtnShadow: 'rgba(27, 94, 32, 0.35)',
};

function CenterScanButton({ onPress, accessibilityState }) {
  const { colors } = useTheme();
  const focused = Boolean(accessibilityState?.selected);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="AI Swine Scanner"
      activeOpacity={0.88}
      onPress={onPress}
      style={styles.scanBtnWrap}
    >
      <View
        style={[
          styles.scanBtn,
          {
            backgroundColor: focused ? '#2E7D32' : '#1B5E20',
            borderColor: '#FDB813',
            borderWidth: 2,
            shadowColor: colors.shadowColor,
          },
          focused && styles.scanBtnFocused,
        ]}
      >
        <Ionicons name={focused ? 'scan' : 'scan-outline'} size={28} color="#FFFFFF" />
      </View>
    </TouchableOpacity>
  );
}

function MainTabs({ user, handleLogout }) {
  const { colors, isDark } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === 'Home') {
            iconName = focused ? 'grid' : 'grid-outline';
          } else if (route.name === 'Scan') {
            iconName = focused ? 'scan' : 'scan-outline';
          } else if (route.name === 'Sorting') {
            iconName = focused ? 'layers' : 'layers-outline';
          } else if (route.name === 'Chatbot') {
            iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
          } else if (route.name === 'User') {
            iconName = focused ? 'person' : 'person-outline';
          }

          return <Ionicons name={iconName} size={21} color={color} />;
        },
        tabBarActiveTintColor: colors.primaryHover,
        tabBarInactiveTintColor: isDark ? '#64748b' : '#94a3b8',
        tabBarShowLabel: true,
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarHideOnKeyboard: true,
        tabBarStyle: [
          styles.tabBar,
          {
            backgroundColor: colors.navBarBg,
            borderColor: colors.navBarBorder,
            shadowColor: colors.shadowColor,
          },
        ],
        tabBarItemStyle: styles.tabBarItem,
        headerShown: false,
        lazy: true,
        unmountOnBlur: false,
      })}
    >
      <Tab.Screen name="Home" options={{ tabBarLabel: 'Command' }}>
        {props => <HomeScreen {...props} user={user} onLogout={handleLogout} />}
      </Tab.Screen>
      <Tab.Screen name="Sorting" options={{ tabBarLabel: 'Triage' }}>
        {props => <SortingGradingScreen {...props} user={user} />}
      </Tab.Screen>
      <Tab.Screen
        name="Scan"
        options={{
          tabBarLabel: 'Scanner',
          tabBarButton: (props) => <CenterScanButton {...props} />,
          tabBarIcon: () => null,
        }}
      >
        {props => <ScanScreen {...props} user={user} />}
      </Tab.Screen>
      <Tab.Screen name="Chatbot" options={{ tabBarLabel: 'AI Vet' }}>
        {props => <ChatbotScreen {...props} user={user} />}
      </Tab.Screen>
      <Tab.Screen name="User" options={{ tabBarLabel: 'Profile' }}>
        {props => <UserScreen {...props} user={user} onLogout={handleLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function AppContent() {
  const { colors, paperTheme, isDark } = useTheme();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const userKey = sanitizeForKey(getUserNamespace(user)) || 'anon';

  const navigationTheme = useMemo(() => {
    const baseNavTheme = isDark ? NavigationDarkTheme : NavigationDefaultTheme;
    return {
      ...baseNavTheme,
      dark: isDark,
      colors: {
        ...baseNavTheme.colors,
        primary: colors.primary,
        background: colors.bgDeep,
        card: colors.navBarBg,
        text: colors.textMain,
        border: colors.navBarBorder,
        notification: colors.primary,
      },
      fonts: baseNavTheme.fonts || {
        regular: { fontFamily: 'System', fontWeight: '400' },
        medium: { fontFamily: 'System', fontWeight: '500' },
        bold: { fontFamily: 'System', fontWeight: '600' },
        heavy: { fontFamily: 'System', fontWeight: '700' },
      },
    };
  }, [isDark, colors]);

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (userData) {
        const parsed = JSON.parse(userData);
        if (!parsed.avatar && parsed.email) {
          const cleanEmail = parsed.email.trim().toLowerCase();
          const cached =
            (await AsyncStorage.getItem(`@pigify_saved_avatar_${cleanEmail}`)) ||
            (parsed.id && (await AsyncStorage.getItem(`@pigify_saved_avatar_${parsed.id}`)));
          if (cached) {
            parsed.avatar = cached;
          }
        }
        setUser(parsed);
      }
    } catch (error) {
      console.error('Error loading user:', error);
    } finally {
      setLoading(false);
      SplashScreen.hideAsync().catch(() => { });
    }
  };

  const handleLogin = async (userData) => {
    let finalUser = { ...userData };
    const cleanEmail = String(userData?.email || '').trim().toLowerCase();
    const userId = String(userData?.id || userData?._id || '').trim();
    if (!finalUser.avatar) {
      const cached =
        (cleanEmail && (await AsyncStorage.getItem(`@pigify_saved_avatar_${cleanEmail}`))) ||
        (userId && (await AsyncStorage.getItem(`@pigify_saved_avatar_${userId}`)));
      if (cached) {
        finalUser.avatar = cached;
      }
    } else if (finalUser.avatar) {
      if (cleanEmail) {
        AsyncStorage.setItem(`@pigify_saved_avatar_${cleanEmail}`, finalUser.avatar).catch(() => { });
      }
      if (userId) {
        AsyncStorage.setItem(`@pigify_saved_avatar_${userId}`, finalUser.avatar).catch(() => { });
      }
    }
    setUser(finalUser);
    AsyncStorage.setItem('user', JSON.stringify(finalUser));
  };

  const handleLogout = async () => {
    const prevUser = user;
    setUser(null);
    await AsyncStorage.removeItem('user');
    await signOutSupabase();
    await clearEnvironmentCaches({ user: prevUser });
  };

  const handleUpdateUser = async (updatedUser) => {
    setUser(updatedUser);
    await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
    const cleanEmail = String(updatedUser?.email || '').trim().toLowerCase();
    const userId = String(updatedUser?.id || updatedUser?._id || '').trim();
    if (updatedUser?.avatar) {
      if (cleanEmail) {
        AsyncStorage.setItem(`@pigify_saved_avatar_${cleanEmail}`, updatedUser.avatar).catch(() => { });
      }
      if (userId) {
        AsyncStorage.setItem(`@pigify_saved_avatar_${userId}`, updatedUser.avatar).catch(() => { });
      }
    }
  };

  useEffect(() => {
    if (
      !user?.token ||
      String(user.token).startsWith('firebase-') ||
      String(user.token).startsWith('demo-')
    )
      return undefined;

    let mounted = true;
    let checking = false;

    const validateSession = async () => {
      if (checking || !mounted) return;
      checking = true;
      try {
        await getSessionStatus(user.token);
      } catch (error) {
        if (!mounted) return;
        if (error?.status === 401 || error?.status === 403) {
          const message = error?.message || 'Your account status changed. Please contact support.';
          const previousUser = user;
          setUser(null);
          await AsyncStorage.removeItem('user');
          await clearEnvironmentCaches({ user: previousUser });
          Alert.alert('Session ended', message);
        }
      } finally {
        checking = false;
      }
    };

    validateSession();
    const intervalId = setInterval(validateSession, 30000);

    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, [user]);

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bgDeep }]}>
        <StatusBar style={colors.statusBarStyle} />
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <PaperProvider theme={paperTheme}>
      <StatusBar style={colors.statusBarStyle} />
      <NavigationContainer theme={navigationTheme}>
        {user ? (
          <Stack.Navigator
            key={`user:${userKey}`}
            screenOptions={{
              headerShown: false,
              cardStyle: { backgroundColor: colors.bgDeep },
              detachInactiveScreens: true,
            }}
          >
            <Stack.Screen name="MainTabs">
              {props => <MainTabs {...props} user={user} handleLogout={handleLogout} key={`tabs:${userKey}`} />}
            </Stack.Screen>
            <Stack.Screen name="Guide" component={GuideScreen} />
            <Stack.Screen name="Weather" component={WeatherScreen} />
            <Stack.Screen name="MappingEnvironment">
              {props => <MappingEnvironmentScreen {...props} user={user} />}
            </Stack.Screen>
            <Stack.Screen name="SurveillanceHub">
              {props => <SurveillanceHubScreen {...props} user={user} />}
            </Stack.Screen>
            <Stack.Screen name="EditProfile">
              {props => <EditProfileScreen {...props} user={user} onUpdateUser={handleUpdateUser} />}
            </Stack.Screen>
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="CommunityForum">
              {props => <CommunityForumScreen {...props} user={user} />}
            </Stack.Screen>
          </Stack.Navigator>
        ) : (
          <AuthScreen onLogin={handleLogin} />
        )}
      </NavigationContainer>
    </PaperProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <RoleProvider>
          <AppContent />
        </RoleProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F7F4',
  },
  tabBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    height: 68,
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
    borderRadius: 34,
    overflow: 'visible',
    backgroundColor: NAV_THEME.barBg,
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 6,
    elevation: 14,
    shadowColor: '#1B5E20',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  tabBarItem: {
    paddingTop: 4,
    paddingBottom: 4,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  scanBtnWrap: {
    top: -18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: NAV_THEME.centerBtn,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
    shadowColor: NAV_THEME.centerBtnShadow,
    shadowOpacity: 0.55,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
  },
  scanBtnFocused: {
    backgroundColor: '#EAB308',
    borderColor: '#0F172A',
    transform: [{ scale: 1.05 }],
  },
});
