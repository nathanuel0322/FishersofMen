import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';

import Maps from '../../screens/Maps.jsx';
import ProfileStack from '../profile/ProfileStack.js';
import Feed from '../../screens/Feed.jsx';

import GlobalStyles from '../../GlobalStyles.js';

import MapsIcon from '../../assets/icons/maps.svg';
import MapsIconChosen from '../../assets/icons/maps-chosen.svg';
import ProfileIcon from '../../assets/icons/profile.svg';
import ChurchDetails from '../../screens/ChurchDetails.jsx';

const Stack = createStackNavigator();

export default function Tabs() {
    const { height, width } = useWindowDimensions();
    // iconSizes is screen width * 0.0586666667
    const iconSizes = width * 0.0586666667;

    return (
        <Stack.Navigator
            initialRouteName='Maps'
            screenOptions={{
                tabBarShowLabel: false,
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
            }}
        >
            <Stack.Screen
                name="Maps"
                component={Maps}
                options={{
                    headerShown: false,
                    tabBarIcon: ({focused}) => (
                        <View style={{top: height > 900 && height * 0.0145788337,}}>
                            {focused
                            ? <MapsIconChosen />
                            : <MapsIcon width={iconSizes} height={iconSizes} />
                            }
                        </View>
                    ),
                }}
            />
            <Stack.Screen
                name="Profile"
                component={ProfileStack}
                options={{
                    headerShown: false,
                    tabBarIcon: ({focused}) => (
                    <View style={{top: height > 900 && height * 0.0145788337,}}>
                        <ProfileIcon 
                        width={width * 0.106666667}
                        height={width * 0.106666667}
                        />
                    </View>
                    ),
                }}
            />
            <Stack.Screen
                name='Feed'
                component={Feed}
                options={{headerShown: false}}
            />
            <Stack.Screen
                name='ChurchDetails'
                component={ChurchDetails}
                options={{headerShown: false}}
            />
        </Stack.Navigator>
    );
}