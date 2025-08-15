import React, { useContext, useEffect, useState } from 'react';
import {Text, View, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions} from 'react-native';
import { BlurView } from 'expo-blur';
import GlobalStyles from '../GlobalStyles';
import SettingsStackHeader from '../components/settings/SettingsStackHeader'
import { supabase } from '../../supabase';
import { AuthContext } from '../components/global/AuthProvider';

export default function BlockedAccounts({navigation}) {
  const { height, width } = useWindowDimensions();
  const [blockedusers, setBlockedUsers] = useState([]);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("users").select("blocked").eq("email", user.email).single();
      if (error) {
        console.log(error);
      } else {
        console.log("blocked users: ", data.blocked);
        if (data.blocked !== null && data.blocked.length) {
          setBlockedUsers(data.blocked);
        }
      }
    })();
  }, []);

  return (
    <View>
      <SettingsStackHeader navigation={navigation} currentPage={'Blocked Accounts'} navtoPage={'Privacy'} hideRightButton={true} />
      {blockedusers.length !== 0 ? (
        <ScrollView style={{height: height * .708}}>
          {blockedusers.map((item, key) => (
            <View key={key} style={[blockedstyles.blockedviews, {paddingTop: 17, paddingBottom: 24,}]}>
              {item[0]}
              <View style={{marginLeft: 14,}}>
                <Text style={[blockedstyles.blockedviewstext, { fontSize: 16, paddingBottom: 8,}]}>{item[1]}</Text>
                <Text style={[blockedstyles.blockedviewstext, { fontSize: 14,}]}>{item[2]}</Text>
              </View>
              <TouchableOpacity onPress={() => console.log("Unblocked!")} style={{overflow: 'hidden', 
                  width: width * .242666667, height: height * .0492610837, borderRadius: 15,
                  marginLeft: 'auto'}}
              >
                  <BlurView intensity={5} 
                      style={{backgroundColor: GlobalStyles.colorSet.neutral11, borderRadius: 15, 
                          width: width * .242666667, height: height * .0492610837, 
                          alignItems: 'center',justifyContent: 'center',
                      }}
                  >
                      <Text style={{color: 'white', fontSize: 14,}}>Unblock</Text>
                  </BlurView>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={[blockedstyles.blockedviews, {paddingTop: 17, paddingBottom: 24, marginTop: height * .3}]}>
          <Text style={[blockedstyles.blockedviewstext, { fontSize: 20, paddingBottom: 8, textAlign: 'center'}]}>No blocked accounts</Text>
        </View>
      )}
    </View>
  );
}

const blockedstyles = StyleSheet.create({
  blockedviews: {
    flexDirection: 'row', 
    paddingLeft: 24,
    paddingRight: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 17,
    width: '100%',
  },
  
  blockedviewstext: {
    color: 'white', 
  },

  aboutbutton: {
    flexDirection: 'row', 
    marginLeft: 24,
    alignItems: 'center',
    paddingVertical: 32,
  },

  abouttext: {
    color: 'white', 
    fontSize: 18, 
    marginLeft: 9,
  },
})
