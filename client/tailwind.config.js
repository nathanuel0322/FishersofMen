/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
    presets: [require("nativewind/preset")],
    theme: {
        extend: {
            // colors: {
            //     primary1: "#21295C",
            //     primary2: "#1B3B6F",
            //     primary3: "#065A82",
            //     primary4: "#1C7293",
            //     primary5: "#9EB3C2",
            // },
        },
    },
    plugins: [],
};
