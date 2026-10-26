// Silences two deprecation warnings raised inside dependencies (nativewind touches every react-native export at
// startup), before expo-router loads them. require() keeps this ordering; imports would be hoisted.
const { LogBox } = require("react-native");
LogBox.ignoreLogs(["SafeAreaView has been deprecated", "ImageBackground is deprecated"]);
require("expo-router/entry");
