import React, { useContext, useEffect, useState } from 'react';
import {Dimensions, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions, Image, Text } from 'react-native';
import SearchBar from '../components/maps/SearchBar.jsx';
import Filter from '../components/maps/Filter.jsx';
import ViewMap from '../components/maps/ViewMap.jsx';
import ProfileIcon from '../assets/icons/profile.svg';
import { AuthContext } from '../components/global/AuthProvider.jsx';

const { width, height } = Dimensions.get("window");
    
const CARD_HEIGHT = height / 14;
const CARD_WIDTH = (height / 3) - 50;

export default function Maps({ navigation }) {
  const { height, width } = useWindowDimensions();
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const { churches } = useContext(AuthContext);

  useEffect(() => {
    if (search === "") {
      setSearchResults([]);
    } else {
      setSearchResults(churches.filter((church) => church.name.toLowerCase().includes(search.toLowerCase())))
    }
  }, [search]);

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
          <SearchBar search={search} setSearch={setSearch} />
          {searchResults.length !== 0 && (
            <ScrollView style={{height: height * .708}}>
              {searchResults.map((church, key) => (
                <TouchableOpacity key={key} style={styles.card} onPress={() => navigation.navigate('ChurchDetails', { church: church })}>
                  {/* if photo reference is undefined, use icon, which is a square, so also alter styles */}
                  <Image source={{uri: church.photo_reference ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${church.photo_reference}&key=${process.env.EXPO_PUBLIC_API_GOOGLE_API_KEY}` : "https://maps.gstatic.com/mapfiles/place_api/icons/v1/png_71/worship_general-71.png"}}
                    style={church.photo_reference ? styles.cardImage : [styles.cardImage, { borderRadius: 70, width: 40, height: 40, flex: 1, marginLeft: "2%" }]}
                    resizeMode="cover"
                  />
                  <View style={styles.textContent}>
                    <Text numberOfLines={1} style={styles.cardtitle}>
                      {church.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.cardAddress}>
                      {church.formatted_address}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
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
  card: {
    padding: 10,
    elevation: 2,
    backgroundColor: "#FFF",
    marginHorizontal: 10,
    shadowColor: "#000",
    shadowRadius: 5,
    shadowOpacity: 0.3,
    shadowOffset: { x: 2, y: -2 },
    height: CARD_HEIGHT,
    width: CARD_WIDTH * 1.2,
    overflow: "hidden",
    borderRadius: 12,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    columnGap: '10%'
  },
  cardImage: {
    flex: 2,
    width: "100%",
    height: "100%",
    alignSelf: "center",
    borderRadius: 12,
  },
  textContent: {
    flex: 5,
    textAlign: "center",
  },
  cardtitle: {
    fontSize: 12,
    marginTop: 5,
    fontWeight: "bold",
    textAlign: "center",
  },
  cardAddress: {
    fontSize: 12,
    color: "#444",
    textAlign: "center",
  },
});