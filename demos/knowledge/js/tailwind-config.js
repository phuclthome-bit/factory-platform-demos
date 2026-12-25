/**
 * js/tailwind-config.js
 * Tailwind CDN config — brand colors (acme-blue/dark/light) & custom font mapping.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        tailwind.config = {
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Inter', 'sans-serif'],
                    },
                    colors: {
                        acme: {
                            blue: '#0055b8', // Màu xanh dương đậm của Acme
                            dark: '#0a192f', // Màu xanh đen cho Footer
                            light: '#eef2f6' // Màu nền nhạt
                        }
                    }
                }
            }
        }
    
