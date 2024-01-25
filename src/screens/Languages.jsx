import React from 'react';
import {Text, View, StyleSheet, ScrollView, Pressable, useWindowDimensions} from 'react-native';
import SettingsStackHeader from '../components/settings/SettingsStackHeader';

import Sepline from '../assets/icons/sepline.svg';

let languages = ['English', 'Spanish'];

export default function Languages({navigation}) {
    const { height, width } = useWindowDimensions();
    return (
        <View>
            <SettingsStackHeader navigation={navigation} currentPage={'Languages'} navtoPage={'Settings'} hideRightButton={true} />
            <ScrollView style={{height: height-270, marginTop: height * .025 }}>
                <View style={{left: 0}}>
                    <Text style={[languagestyles.settingspressablestext, {marginLeft: 24, marginTop: 16,}]}>Languages</Text>
                    {languages.map((item, key) => (
                        <View key={key} style={[languagestyles.blockedviews, {marginTop: 8,}]}>
                            <Pressable style={{ flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center' }}>
                                <View style={[languagestyles.settingspressables, {marginLeft: 0}]}>
                                    <Text style={languagestyles.settingspressablestext}>{item}</Text>
                                </View>
                            </Pressable>
                            {key === languages.length - 1 ? null :
                                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                                    <Sepline width={width * .872} height={1} preserveAspectRatio="none" />
                                </View>
                            }
                        </View>
                    ))}
                </View>
            </ScrollView>
        </View>
    );
}

const languagestyles = StyleSheet.create({
  settingspressables: {
    flexDirection: 'row', 
    marginLeft: 24,
    alignItems: 'center',
    paddingVertical: 32,
  },
  
  settingspressablestext: {
    color: 'white', 
    fontSize: 18, 
    marginLeft: 9,
  },

  blockedviews: {
    paddingLeft: 10,
    paddingRight: 24,
    alignItems: 'flex-start',
    width: '92%',
    marginVertical: 8,
    marginHorizontal: 15,
  },
})
