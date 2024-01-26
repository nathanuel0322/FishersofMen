import React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import Settings from '../../screens/Settings.jsx';
import Privacy from '../../screens/Privacy';
import AccountDetails from '../../screens/AccountDetails';
import BlockedAccounts from '../../screens/BlockedAccounts.jsx';

const Stack = createStackNavigator();

export default function SettingsStack({navigation}) {
    return(
        <Stack.Navigator initialRouteName='Settings'>
            <Stack.Screen 
                name='Settings'
                component={Settings}
                options={{headerShown: false}} 
            />
            <Stack.Screen 
                name='Privacy'
                component={Privacy}
                options={{headerShown: false}} 
            />
            <Stack.Screen 
                name='Account Details'
                component={AccountDetails}
                options={{headerShown: false}} 
            />
            <Stack.Screen 
                name='Blocked Accounts'
                component={BlockedAccounts}
                options={{headerShown: false}} 
            />
        </Stack.Navigator>
    );
}