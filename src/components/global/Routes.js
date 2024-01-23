import {GestureHandlerRootView} from 'react-native-gesture-handler';
import React, {useContext, useState, useEffect, useCallback} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import Theme from './theme.js';
import { ActivityIndicator, SafeAreaView, StatusBar, StyleSheet, View} from 'react-native';
import * as Location from 'expo-location';

import AuthStack from './AuthStack.js';
import Tabs from './MainStack.js';
import * as SplashScreen from 'expo-splash-screen';

import { supabase } from '../../../supabase.js';
import { AuthContext } from './AuthProvider.jsx';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

export const Routes = () => {
  const { currentUserId, setCurrentUserId, location, setLocation } = useContext(AuthContext);
  const [appIsReady, setAppIsReady] = useState(false);
  const [session, setSession] = useState(null);
  const [sessionchecked, setSessionChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    async function initialCheckSession() {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session)
      setSessionChecked(true)
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.log('Permission to access location was denied');
      }
  
      let location = await Location.getCurrentPositionAsync({});
      setLocation(location);

      setLoading(false) // Set loading to false after the session status has been determined
    }

    initialCheckSession();
    if (process.env.NODE_ENV === "production") {
      initializeSignal();
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setSessionChecked(true)
    })
    
    // Set app as ready after initial setup
    setAppIsReady(true);

    return () => subscription.unsubscribe()
  }, [])

  // useEffect(() => {
  //   async function hidescreen() {
  //     console.log("hidescreen")
  //   }
  //   hidescreen();
  // }, [user])

  
  const onLayoutRootView = useCallback(async () => {
    if (appIsReady) {
      // This tells the splash screen to hide immediately! If we call this after
      // `setAppIsReady`, then we may see a blank screen while the app is
      // loading its initial state and rendering its first pixels. So instead,
      // we hide the splash screen once we know the root view has already
      // performed layout.
      await SplashScreen.hideAsync();
    }
  }, [appIsReady]);

  if (loading) {
    return <ActivityIndicator size="large" />
  }

  return (
    <NavigationContainer theme={Theme}>
      <GestureHandlerRootView style={{flex: 1}} onLayout={onLayoutRootView}>
        <View style={styles.safearea}>
          <StatusBar barStyle="light-content" />
          {session ?
            <Tabs />
          : 
            <AuthStack />
          }
        </View>
      </GestureHandlerRootView>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  safearea: {
    width: '100%',
    height: '100%',
    backgroundColor: '#0A0B14',
  }, 
});