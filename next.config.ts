import type {NextConfig} from 'next';
const config:NextConfig={output:'export',distDir:process.env.ATHLEVO_NEXT_DIST||'.next',images:{unoptimized:true},trailingSlash:true};
export default config;
