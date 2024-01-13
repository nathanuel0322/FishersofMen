import React from 'react';
import {StyleSheet, View, useWindowDimensions,} from 'react-native';
import SearchBar from '../components/maps/SearchBar.jsx';
import Filter from '../components/maps/Filter.jsx';
import ViewMap from '../components/maps/ViewMap.jsx';

export default function Maps() {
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
        }}
      >
        <View
          style={{
            flex: 5,
            marginHorizontal: 5,
          }}
        >
          <SearchBar />
        </View>
        <View style={{flex: 1, marginHorizontal: 5,}}>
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
        <ViewMap />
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