import React, {useCallback, useContext, useEffect, useState} from 'react';
import {Text, View, StyleSheet, TouchableOpacity, Switch, useWindowDimensions} from 'react-native';
import SettingsStackHeader from '../components/settings/SettingsStackHeader'; 
import PrivateIcon from '../assets/icons/privateicon.svg'; 
import Sepline from '../assets/icons/sepline.svg';
import BlockedIcon from '../assets/icons/blockedicon.svg';
import { AuthContext } from '../components/global/AuthProvider';
import { supabase } from '../../supabase';

export default function Privacy({navigation}) {
  const [isEnabled, setIsEnabled] = useState(false);
  const { height, width } = useWindowDimensions();
  const [isPrivate, setIsPrivate] = useState(false);
  const { user } = useContext(AuthContext);
  
  useEffect(() => {
    (async () => {
      const { data: userdata, error: usererror } = await supabase.from("users").select("*").eq("email", user.email).single();
      if (usererror) {
        console.log("error getting user data:", usererror);
      } else {
        // console.log("user data:", userdata);
        if (userdata.private) {
          setIsPrivate(true);
        }
      }
    })()
  }, []);

  // useEffect(() => {
  //   console.log("isPrivate updated to:", isPrivate);
  // }, [isPrivate]);

  async function switchPrivacy(prev) {
    const { data, error } = await supabase.from("users").update({ private: !prev }).eq("email", user.email).select();
    if (error) { 
      console.error("error updating user data:", error);
    } else {
      console.log("data:", data);
      setIsPrivate(!prev);
    }
  }
    
  return (
    <View>
      <SettingsStackHeader navigation={navigation} currentPage={'Privacy'} navtoPage={'Settings'} hideRightButton={true} />
      <View style={{left: 0}}>
          <Text style={[settingsstyles.settingspressablestext, {marginLeft: 24, marginTop: 16,}]}>Account Privacy</Text>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'}}>
              <View style={settingsstyles.settingspressables}>
                <PrivateIcon />
                <Text style={settingsstyles.settingspressablestext}>Private Account</Text>
              </View>
              <Switch
                trackColor={{ false: 'rgba(29, 32, 45, 1)', true: 'rgba(243, 115, 112, 1)' }}
                thumbColor={'white'}
                ios_backgroundColor="rgba(14, 17, 28, 1)"
                onValueChange={switchPrivacy.bind(this, isPrivate)}
                value={isPrivate}
                style={{marginRight: 32, transform: [{scaleX: 1.1}, {scaleY: 1.1}]}}
              />
          </View>
          <View>
            <Sepline width={width} height={1} preserveAspectRatio="none" />
          </View>
          <Text style={[settingsstyles.settingspressablestext, {marginLeft: 24, marginTop: 24,}]}>Connections</Text>
          <TouchableOpacity style={settingsstyles.settingspressables} onPress={() => navigation.navigate("Blocked Accounts")}>
            <BlockedIcon />
            <Text style={settingsstyles.settingspressablestext}>Blocked Accounts</Text>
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
    fontSize: 16, 
    marginLeft: 8,
  },
})
