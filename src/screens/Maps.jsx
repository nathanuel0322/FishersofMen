import React from 'react';
import {StyleSheet, TouchableOpacity, View, useWindowDimensions,} from 'react-native';
import SearchBar from '../components/maps/SearchBar.jsx';
import Filter from '../components/maps/Filter.jsx';
import ViewMap from '../components/maps/ViewMap.jsx';
import ProfileIcon from '../assets/icons/profile.svg';

export default function Maps({ navigation }) {
  const { height, width } = useWindowDimensions();
  return (
    <View style={styles.container}>
      <View
        style={{
          flex: 1,
          width: width-41,
          height: 55,
          flexDirection: 'row',
          marginHorizontal: 18,
          paddingHorizontal: -5,
          gap: 8,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <TouchableOpacity style={{
          flex: 1,
          borderRadius: 18, 
          backgroundColor: GlobalStyles.colorSet.neutral11,
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
        }} onPress={() => navigation.navigate('Profile')}>
          <ProfileIcon width={20} height={20} marginHorizontal={4} />
        </TouchableOpacity>
        <View style={{ flex: 5 }}>
          <SearchBar />
        </View>
        <View style={{ flex: 1 }}>
          <Filter />
        </View>
      </View>
      <View
        style={{
          marginTop: height * 0.0480295567,
          bottom: 0,
          zIndex: -1,
        }}
      >
        <ViewMap navigation={navigation} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'absolute',
    top: 56,
  },
});