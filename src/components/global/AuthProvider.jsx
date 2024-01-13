import React, {createContext, useEffect, useState} from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import * as Location from 'expo-location';
import { Alert, useWindowDimensions } from 'react-native';
import { auth } from '../../../firebase';

export const AuthContext = createContext();

export const AuthProvider = ({children}) => {
  const [user, setUser] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const { height, width } = useWindowDimensions();
  
  useEffect(() => {(async () => {
    let { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setErrorMsg('Permission to access location was denied');
      return;
    }

    let location = await Location.getCurrentPositionAsync({});
    setLocation(location);
  })();
  }, []);

  
  async function _getLocationAsync (isknown) {
    let { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      console.log('Permission to access location was denied');
      return;
    }
    if (isknown){
      console.log('current location is known');
      setLocation(await Location.getLastKnownPositionAsync({}));
    }
    else {
      console.log('current location is unknown');
      setLocation(await Location.getCurrentPositionAsync({}));
    }
  }
  
  async function showNavBar(navigation) {
    navigation.setOptions({
      tabBarStyle: {
        display: 'flex',
        position: 'absolute',
        bottom: 25,
        left: 20,
        right: 20,
        elevation: 24,
        backgroundColor: GlobalStyles.colorSet.primary1,
        borderRadius: 25,
        height: 70,
        width: width * 0.914666667,
        shadowOffset: {
          width: 0,
          height: 12,
        },
        shadowOpacity: 0.58,
        shadowRadius: 16.0,
        opacity: 1,
      },
    });
}

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        currentUserId,
        setCurrentUserId,
        loading,
        setLoading,
        location,
        setLocation,
        _getLocationAsync,
        showNavBar,
        login: async (email, password) => {
          await signInWithEmailAndPassword(auth, email, password)
          .then(() => {
            Alert.alert('Signed in!', '', [
              { text: 'OK', onPress: () => console.log('User account signed in!')},
            ]);
          })
          .catch(error => {
            if (error.code === 'auth/invalid-email') {
              Alert.alert('That email address is invalid!', '', [
                { text: 'OK', onPress: () => console.log('That email address is invalid!')},
              ]);
            }
            if (error.code === 'auth/user-not-found') {
              Alert.alert('There is no user account linked to this email!', '', [
                { text: 'OK', onPress: () => console.log('There is no user account linked to this email!')},
              ]);
            }
            if (error.code === 'auth/wrong-password') {
              Alert.alert('Incorrect password! Please try again.', '', [
                { text: 'OK', onPress: () => console.log('Incorrect password! Please try again.')},
              ]);
            }
            if (error.code === 'auth/user-disabled') {
              Alert.alert('This user is currently disabled.', '', [
                { text: 'OK', onPress: () => console.log('This user is currently disabled.')},
              ]);
            }
            console.error(error);
          });
        },
        register: async (email, password) => {
          await createUserWithEmailAndPassword(auth, email, password)
            .then(() => {
              console.log('Account created & signed in!')
              Alert.alert('Signed in!', '', [
                { text: 'OK', onPress: () => console.log('User account created & signed in!')},
              ]);
            })
            .catch(error => {
              if (error.code === 'auth/email-already-in-use') {
                Alert.alert('That email address is already in use!', '', [
                  { text: 'OK', onPress: () => console.log('Email address is already in use')},
                ]);
              }
              if (error.code === 'auth/invalid-email') {
                console.log('This email is invalid');
              }
              if (error.code === 'auth/operation-not-allowed') {
                console.error(error);
              }
              if (error.code === 'auth/weak-password') {
                console.log('Please create a stronger password.');
              }
              console.error(error);
            });
        },
        logout: async () => {
          await signOut(auth)
            .then(() => console.log('Signed out!'))
            .catch(error => {
              console.error(error);
            });
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};