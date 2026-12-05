import { buildEmbedPermissionsPolicy } from "./lib/embed-permissions-policy.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            // Empty allowlists disable media and sign-in for every embed. See lib/embed-permissions-policy.mjs.
            key: 'Permissions-Policy',
            value: buildEmbedPermissionsPolicy(),
          },
          {
            // YouTube Error 153 is a missing Referer. Same-origin would strip it on the embed request.
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  transpilePackages: ['@coinbase/onchainkit', '@tanstack/react-query', 'wagmi'],
  webpack: (config) => {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"]
    });

    config.resolve.alias = {
      ...config.resolve.alias,
      '@react-native-async-storage/async-storage': false,
    }
    
    // Ensure proper module resolution for ESM packages
    config.resolve.extensionAlias = {
      '.js': ['.js', '.ts', '.tsx'],
      '.jsx': ['.jsx', '.tsx'],
    };
    
    return config
  },
  turbopack: {
    resolveExtensions: ['.mjs', '.js', '.tsx', '.ts', '.jsx', '.json'],
  },
}

export default nextConfig
