import React, {useContext, useEffect, useRef, useState} from 'react';
import {View, Text, TouchableOpacity, Image, StyleSheet, Alert, KeyboardAvoidingView, Animated, Keyboard, Platform, useWindowDimensions} from 'react-native';
import FormInput from '../components/global/FormInput.jsx';
import FormButton from '../components/global/FormButton.jsx';
import { AuthContext } from '../components/global/AuthProvider';
import GlobalStyles from '../GlobalStyles';

const SignupScreen = ({navigation}) => {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const { height } = useWindowDimensions();

  const { register } = useContext(AuthContext);

  // when Keyboard will show, specfically when "Confirm Password" is selected, page will scroll up
  const keyboardHeight = useRef(new Animated.Value(0)).current;
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const keyboardHide = (event) => {
    setKeyboardOpen(false);
    Animated.timing(keyboardHeight, {
      duration: event.duration,
      toValue: 0,
      useNativeDriver: true,
    }).start();
  }

  const keyboardHeightInterpolate = keyboardHeight.interpolate({
    inputRange: [0, height * .1],
    outputRange: [0, -height * .1],
  })
  const keyboardStyle = {
    transform: [
      {
        translateY: keyboardHeightInterpolate,
      }
    ]
  }

  useEffect(() => {
    const keyboardWillHideListener = Keyboard.addListener(
      'keyboardWillHide',
      keyboardHide
    );

    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      keyboardHide
    );
    return () => {
      keyboardWillHideListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);
  
  return(
    <Animated.View style={[styles.container, keyboardStyle]}>
      <Image 
        source={require('../assets/images/mainicon.jpeg')}
        style={styles.image}
      />
      <Animated.Text style={styles.text}>
        Create an Account
      </Animated.Text>

      <FormInput
        labelValue={email}
        onChangeText={(userEmail) => setEmail(userEmail)}
        placeholderText="Email"
        iconType="user"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <FormInput
        labelValue={username}
        onChangeText={(userName) => setUsername(userName)}
        placeholderText="Username"
        iconType="user"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <FormInput
        labelValue={password}
        onChangeText={(userPassword) => setPassword(userPassword)}
        placeholderText="Password"
        iconType="lock"
        secureTextEntry={true}
      />
      
      <FormInput
        labelValue={confirmPassword}
        onChangeText={(userPassword) => setConfirmPassword(userPassword)}
        placeholderText="Confirm Password"
        iconType="lock"
        secureTextEntry={true}
        onFocus={() => {
          console.log('keyboardOpen', keyboardOpen);
          Animated.timing(keyboardHeight, {
            duration: 100,
            toValue: height * .1,
            useNativeDriver: true,
          }).start();
        }}
      />

      <FormButton
        buttonTitle="Sign Up"
        onPress={async() => (email !== '' && username !== '' && password !== '' && confirmPassword !== '') ?
          (password === confirmPassword ?
            await register(email, username, password)
          :
            Alert.alert("Passwords don't match!")
          ) :
            Alert.alert("Please fill in all fields!")
        }
      />

      <TouchableOpacity
        style={styles.navButton}
        onPress={() => navigation.navigate('Login')}>
        <Text style={styles.navButtonText}>
          Have an account? Sign In
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default SignupScreen;

const styles = StyleSheet.create({
  container: {
    marginTop: -75,
    flex: 1,
    backgroundColor: GlobalStyles.colorSet.primary1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontSize: 28,
    marginBottom: 50,
    color: GlobalStyles.colorSet.white,
  },
  navButton: {
    marginTop: 15,
  },
  navButtonText: {
    fontSize: 18,
    fontWeight: '500',
    color: GlobalStyles.colorSet.accent1,
  },
  textPrivate: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 35,
    justifyContent: 'center',
  },
  color_textPrivate: {
    fontSize: 13,
    fontWeight: '400',
    color: 'grey',
  },
  image: {
    marginBottom: 40,
    width: '50%',
    height: '25%',
    borderRadius: 12
  },
});