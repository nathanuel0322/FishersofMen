import React, { createRef, useContext, useEffect, useRef, useState } from 'react';
import {Dimensions, ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions, Image, Text, Pressable } from 'react-native';
import SearchBar from '../components/maps/SearchBar.jsx';
import ViewMap from '../components/maps/ViewMap.jsx';
import ProfileIcon from '../assets/icons/profile.svg';
import { AuthContext } from '../components/global/AuthProvider.jsx';
import { FontAwesome } from '@expo/vector-icons';

const { width, height } = Dimensions.get("window");
    
const CARD_HEIGHT = height / 14;

export default function Maps({ navigation }) {
  const { height, width } = useWindowDimensions();
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isPressableVisible, setIsPressableVisible] = useState(true);
  const [isScrollViewVisible, setIsScrollViewVisible] = useState(true);
  const { churches } = useContext(AuthContext);
  const mapView = createRef();
  const scrollRef = useRef();

  useEffect(() => {
    if (search === "") {
      setSearchResults([]);
    } else {
      setSearchResults(churches.filter((church) => containsAllLetters(church.name.toLowerCase(), search.toLowerCase())));
    }
    // If searchResults is not empty, set isPressableVisible to true
    if (searchResults.length !== 0) {
      setIsPressableVisible(true);
    }
  }, [search]);

  useEffect(() => {
    if (searchResults.length > 0) {
      setIsScrollViewVisible(true);
    }
  }, [searchResults]);

  function containsAllLetters(word, search) {
    let letters = Array.from(search);
    return letters.every(letter => word.includes(letter));
  }

  const onMarkerandCardPress = (marker, index) => {
    setIsPressableVisible(false);
    setIsScrollViewVisible(false);
    mapView.current?.animateToRegion({
      latitude: marker.lat,
      longitude: marker.lng,
      latitudeDelta: 0.004757,
      longitudeDelta: 0.006866,
    }, 1000)
    
    console.log("scrolling to:", index ? index : churches.findIndex(church => church.name === marker.name))
    // Find the index of the selected church in the full list of churches if it is not passed as an argument
    scrollRef.current.scrollToIndex({ index: index ? index : churches.findIndex(church => church.name === marker.name), animated: true, viewPosition: 0.5 })
  }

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
        {isPressableVisible && searchResults.length !== 0 && (
          <Pressable style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: -18,
            right: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            zIndex: 10,
            height: height,
            width: width,
          }} onPress={() => {setSearchResults([]); setIsPressableVisible(false)}}>
          </Pressable>
        )}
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
        <View style={{ flex: 5, zIndex: 20 }} id='search'>
          <SearchBar search={search} setSearch={setSearch} onPressFunc={() => {setIsScrollViewVisible(true)}} />
          {isScrollViewVisible && searchResults.length !== 0 && (
            <ScrollView style={{ flexDirection: 'column', position: 'absolute',
              marginTop: height * .075, width: '100%', maxHeight: height * .8
            }}>
              {searchResults.map((church, key) => (
                <TouchableOpacity key={key} style={styles.card}
                  onPress={() => 
                    // navigation.navigate('ChurchDetails', { church: church })
                    onMarkerandCardPress(church, key)
                  }
                >
                  {/* if photo  reference is undefined, use icon, which is a square, so also alter styles */}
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
        <TouchableOpacity style={{
            flex: 1,
            borderRadius: 18, 
            backgroundColor: GlobalStyles.colorSet.neutral11,
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
          }} onPress={() => navigation.navigate('Feed')}
        >
          <FontAwesome name="globe" size={24} color="white" />
        </TouchableOpacity>
      </View>
      <View
        style={{
          marginTop: height * 0.0480295567,
          bottom: 0,
          zIndex: -1,
        }}
      >
        <ViewMap navigation={navigation} mapView={mapView} scrollRef={scrollRef} onMarkerandCardPress={onMarkerandCardPress} />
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
    shadowColor: "#000",
    shadowRadius: 5,
    shadowOpacity: 0.3,
    shadowOffset: { x: 2, y: -2 },
    height: CARD_HEIGHT,
    width: '100%',
    overflow: "hidden",
    borderRadius: 12,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    columnGap: '10%',
    marginVertical: height * 0.005,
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