import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
 plugins:[react()],
 server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/api':{
  target:'http://127.0.0.1:8787',changeOrigin:true,
  configure(proxy){proxy.on('proxyReq',(outgoing,incoming)=>{
   // Only the trusted loopback frontend is rewritten for local two-port development.
   // Cross-origin requests keep their original Origin and are rejected by the API.
   if(incoming.headers.origin==='http://127.0.0.1:5173')outgoing.setHeader('Origin','http://127.0.0.1:8787');
  });}
 }}}
});
