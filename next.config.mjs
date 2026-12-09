/** @type {import('next').NextConfig} */
export default {
  experimental: {
    serverComponentsExternalPackages: ['passkit-generator', 'node-forge', '@prisma/client'],
    // passkit-generator reads these files at runtime; make sure Vercel ships them with the functions
    outputFileTracingIncludes: { '/api/**/*': ['./passmodel/**/*'] }
  }
};
