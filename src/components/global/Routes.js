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
  const { currentUserId, setCurrentUserId, setLocation, setUser, setChurches } = useContext(AuthContext);
  const [appIsReady, setAppIsReady] = useState(false);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    async function initialCheckSession() {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session)
      const { data: { user } } = await supabase.auth.getUser();
      console.log("user: ", user)
      // get username of user from "users" table
      if (user) {
        const { data: userdata, error: usererror } = await supabase.from("users").select("*").eq("email", user.email);
        if (usererror) {
          console.log("usererror: ", usererror)
        }
        console.log("userdata: ", userdata)
        console.log("\nuser set to: ", Object.assign(user, userdata[0]))
        setUser(Object.assign(user, userdata[0]))
      }
      // setUser(
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        console.log('Permission to access location was denied');
      }
  
      let location = await Location.getCurrentPositionAsync({});
      setLocation(location);

      const { data: churchdata, error: churcherror } = await supabase.from("churches").select("*");
      if (churcherror) {
        console.log(error);
      } else {
        // console.log("churches:", churchdata);
        setChurches(churchdata);
      }

      setLoading(false) // Set loading to false after the session status has been determined
    }

    initialCheckSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    })
    
    // Set app as ready after initial setup
    setAppIsReady(true);

    return () => subscription.unsubscribe()
  }, [])
  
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
    // align in very center
    return <ActivityIndicator size="large" style={{flex: 1, justifyContent: 'center', alignItems: 'center'}} />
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