import React, {useEffect} from 'react';
import {Text, View, StyleSheet, TouchableOpacity, useWindowDimensions} from 'react-native';
import { BlurView } from 'expo-blur';
import GlobalStyles from '../GlobalStyles';

import ArrowLeftIcon from '../assets/icons/arrowlefticon.svg'; 
import LanguageIcon from '../assets/icons/languageicon.svg';
import SocialMediaIcon from '../assets/icons/socialmediaicon.svg';
import PrivacyIcon from '../assets/icons/privacyicon.svg';
import AccountIcon from '../assets/icons/accountdetailicon.svg';

export default function AccountDetails({navigation}) {
    const { height, width } = useWindowDimensions();

  useEffect(() => {
    navigation.getParent()?.setOptions({
      tabBarStyle: {
        display: "none",
      }
    });
    return () => navigation.getParent()?.setOptions({
        tabBarStyle: {display: 'flex',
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
  }, [navigation]);

  return (
    <View>
        <View style={{backgroundColor: GlobalStyles.colorSet.neutral12, flexDirection: 'row',
            width: '100%', height: height * .184729064, alignItems: 'center'}}
        >
            <TouchableOpacity style={{marginLeft: 27, overflow: 'hidden', width: width * .133333333, 
                    height: width * .133333333, borderRadius: 46, top: 10,}}
                onPress={() => navigation.navigate("ProfileMain")}
            >
                <BlurView intensity={5} 
                    style={{backgroundColor: GlobalStyles.colorSet.neutral11, borderRadius: 46, 
                        width: width * .133333333, height: width * .133333333, 
                        alignItems: 'center',justifyContent: 'center',
                    }}
                >
                    <ArrowLeftIcon />
                </BlurView>
            </TouchableOpacity>
            <Text style={{color: 'white', fontFamily: GlobalStyles.fontSet.fontsemibold, fontSize: 20, 
                paddingLeft: width * .215, top: 10,}}
            >
                Settings
            </Text>
        </View>
        <View style={{left: 0}}>
            <TouchableOpacity style={settingsstyles.settingspressables} onPress={() => console.log(navigation.getState().index)}>
                <LanguageIcon />
                <Text style={settingsstyles.settingspressablestext}>Language</Text>
            </TouchableOpacity>
            <TouchableOpacity style={settingsstyles.settingspressables}>
                <SocialMediaIcon />
                <Text style={settingsstyles.settingspressablestext}>Social Media</Text>
            </TouchableOpacity>
            <TouchableOpacity style={settingsstyles.settingspressables}>
                <PrivacyIcon />
                <Text style={settingsstyles.settingspressablestext}>Privacy</Text>
            </TouchableOpacity>
            <TouchableOpacity style={settingsstyles.settingspressables}>
                <AccountIcon />
                <Text style={settingsstyles.settingspressablestext}>Account Details</Text>
            </TouchableOpacity>
        </View>
    </View>
  );
}

const settingsstyles = StyleSheet.create({
  settingspressables: {
    flexDirection: 'row', 
    marginLeft: 24,
    alignItems: 'center',
    paddingVertical: 32,
  },
  
  settingspressablestext: {
    color: 'white', 
    fontFamily: GlobalStyles.fontSet.fontsemibold, 
    fontSize: 18, 
    marginLeft: 9,
  },
})
