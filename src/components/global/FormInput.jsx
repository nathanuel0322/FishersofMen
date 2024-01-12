import React, { useContext } from 'react';
import {View, TextInput, StyleSheet} from 'react-native';
import GlobalStyles from '../../GlobalStyles';
import { AuthContext } from './AuthProvider';

const FormInput = ({labelValue, placeholderText, iconType, ...rest}) => {
    const { loading } = useContext(AuthContext);
    return (
        <View style={[styles.inputView, { width: loading ? Globals.globalDimensions.width * .7 : 300 }]}>
        <TextInput
            value={labelValue}
            style={[styles.TextInput, { width: loading ? Globals.globalDimensions.width * .7 : 300 }]}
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

  TextInput: {
    height: 100,
    flex: 1,
    padding: 10,
    textAlign: 'center',
  },
});