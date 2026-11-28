import {handleVercel} from '../server/vercel.ts';
export default {fetch(request:Request){return handleVercel(request,process.env);}};
