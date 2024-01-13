import {GestureHandlerRootView} from 'react-native-gesture-handler';
import React, {useContext, useState, useEffect, useCallback} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {onAuthStateChanged } from 'firebase/auth';
import {AuthContext} from './AuthProvider';
import Theme from './theme.js';
import { SafeAreaView, StatusBar, StyleSheet, View} from 'react-native';

import AuthStack from './AuthStack.js';
import Tabs from './MainStack.js';
import * as SplashScreen from 'expo-splash-screen';

import { auth } from '../../../firebase.js';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

export const Routes = () => {
  const { currentUserId, setCurrentUserId } = useContext(AuthContext);
  const [appIsReady, setAppIsReady] = useState(false);
  const {user, setUser} = useContext(AuthContext);
  
  useEffect(() => {
    // Update state here
    if (auth.currentUser != null){
      setCurrentUserId(auth.currentUser.uid);
    }
  }, []); // Empty dependency array means this effect runs once on mount

  // const onLayoutRootView = useCallback(async () => {
  //   console.log("onLayoutRootView");
  //   if (appIsReady) {
  //     await SplashScreen.hideAsync();
  //   }
  // }, [appIsReady])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async(user) => {
      if (user) {
        console.log("user is: " + user.uid);
        // await SplashScreen.hideAsync();
      } else {
        console.log("user in unsub is null");
        // await SplashScreen.hideAsync();
      }
      await SplashScreen.hideAsync();
      setUser(user);
      // setAppIsReady(true);
    });
    return unsubscribe;
  }, []);

  // useEffect(() => {
  //   async function hidescreen() {
  //     console.log("hidescreen")
  //   }
  //   hidescreen();
  // }, [user])

  return (
    <NavigationContainer theme={Theme}>
      <GestureHandlerRootView style={{flex: 1}}
      // onLayout={onLayoutRootView}
      >
        <View style={styles.safearea}>
          <StatusBar barStyle="light-content" />
          {user ?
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