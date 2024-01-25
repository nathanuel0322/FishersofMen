import React from 'react';
import {Text, View, TouchableOpacity, Pressable, StyleSheet, useWindowDimensions} from 'react-native';
import { BlurView } from 'expo-blur';
import GlobalStyles from '../../GlobalStyles';
import { Ionicons } from '@expo/vector-icons';
import AddIcon from '../../assets/icons/addicon.svg';

export default function SettingsStackHeader({ navigation, currentPage, hideLeftButton=false, hideRightButton }) {
    const { height, width } = useWindowDimensions();
    return (
        <View style={[sshstyles.mainview, { height: height * .15 }]}>
            <TouchableOpacity style={[sshstyles.pressable, {opacity: hideLeftButton ? 0 : 1, 
                backgroundColor: GlobalStyles.colorSet.neutral11, marginTop: '5%'
            }]} onPress={() => {!hideLeftButton && navigation.goBack()}}>
                <Ionicons name="chevron-back" size={30} color="white" />
            </TouchableOpacity>
            <Text style={{color: 'white', fontSize: 20, marginTop: '5%' }}>
                {currentPage}
            </Text>
            <TouchableOpacity style={[sshstyles.pressable, {opacity: hideRightButton && 0, backgroundColor: GlobalStyles.colorSet.neutral12, marginTop: '5%' }]}
                onPress={() => {
                    navigation.setOptions({tabBarStyle: {display: "none",}});
                }}
            >
                <BlurView intensity={5} 
                    style={{backgroundColor: GlobalStyles.colorSet.cyan6, borderRadius: 46, 
                        width: '13.3333333%', height: '13.3333333%', 
                        alignItems: 'center',justifyContent: 'center',
                    }}
                >
                    <AddIcon />
                </BlurView> 
            </TouchableOpacity>
        </View>
    )
}

const sshstyles = StyleSheet.create({
    mainview: {
        backgroundColor: GlobalStyles.colorSet.neutral12,
        flexDirection: 'row',
        width: '100%',
        alignItems: 'center',
        justifyContent: 'space-around',
    },
    pressable: {
        width: '13.5%',
        height: '40%',
        borderRadius: 999,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
});