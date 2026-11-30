import type {NextConfig} from 'next';
const vercel=process.env.VERCEL==='1'||process.env.ATHLEVO_DEPLOY_TARGET==='vercel';
const config:NextConfig={
 ...(vercel?{outputFileTracingIncludes:{'/api/[...path]':['./migrations/*.sql']}}:{output:'export' as const}),
 distDir:process.env.ATHLEVO_NEXT_DIST||'.next',images:{unoptimized:true},trailingSlash:true,
};
export default config;
