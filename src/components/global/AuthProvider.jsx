import React, {createContext, useEffect, useState} from 'react';
import * as Location from 'expo-location';
import { Alert, useWindowDimensions } from 'react-native';
import { supabase } from '../../../supabase';

export const AuthContext = createContext();

export const AuthProvider = ({children}) => {
  const [user, setUser] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const { width } = useWindowDimensions();
  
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
          const res = await supabase.auth.signInWithPassword({ email, password })
          if (res.error) {
            console.error(res.error)
            Alert.alert(`${res.error.message}`)
          } else {
            console.log('Signed in!')
            Alert.alert('Signed in!', '', [
              { text: 'OK', onPress: () => console.log('User account signed in!')},
            ]);
          }
        },
        register: async (email, username, password) => {
          const res = await supabase.auth.signUp({ email, password,
            options: { data: { email, username } }
          })
          if (res.error) {
            console.error(res.error)
            Alert.alert(`${res.error.message}`)
          } else {
            // also save to users table in database
            const { error } = await supabase.from('users').insert({ email, username })
            if (error) {
              console.error(error)
              Alert.alert(`${error.message}`)
            } else {
              console.log('Signed up!')
              Alert.alert('Signed up!', '', [
                { text: 'OK', onPress: () => console.log('User account signed up!')},
              ]);
            }
          }
        },
        logout: async () => {
          await supabase.auth.signOut()
            .then(async (val) => {
              if (val.error) {
                console.error(val.error)
                Alert.alert(`${val.error.message}`)
              } else {
                setCurrentUserId(null);
                console.log('Signed out!')
                Alert.alert('Signed out!', '', [
                  { text: 'OK', onPress: () => console.log('User account signed out!')},
                ]);
              }
            })
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};