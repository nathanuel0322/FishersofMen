import React, { useContext } from 'react';
import {View, TextInput, StyleSheet, useWindowDimensions} from 'react-native';
import GlobalStyles from '../../GlobalStyles';
import { AuthContext } from './AuthProvider';
import { groupstyles } from '../../groupstyles.js'

const FormInput = ({labelValue, placeholderText, iconType, ...rest}) => {
  const { width, height } = useWindowDimensions();
    const { loading } = useContext(AuthContext);
    return (
        <View style={[styles.inputView, { width: loading ? width * .7 : 300 }]}>
        <TextInput
          value={labelValue}
          style={[groupstyles.TextInput, { width: loading ? width * .7 : 300 }]}
          numberOfLines={1}
          placeholder={placeholderText}
          placeholderTextColor="#666"
          {...rest}
        />
        </View>
    );
};

export default FormInput;

const styles = StyleSheet.create({
  inputView: {
    backgroundColor: GlobalStyles.colorSet.white,
    borderRadius: 30,
    height: 45,
    marginBottom: 20,
    alignItems: "center",
    justifyContent: 'center',
  },
});