// Synthetic, local-only MCP server. It implements only the benchmark contract.
import {createInterface} from 'node:readline';
const input=createInterface({input:process.stdin,crlfDelay:Infinity});
for await(const line of input){
  let message;
  try{message=JSON.parse(line);}catch{continue;}
  const {id,method,params}=message;
  if(id===undefined)continue;
  let result,error;
  switch(method){
    case 'initialize':
      result={protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'synthetic-calibration',version:'1'}};
      break;
    case 'ping': result={};break;
    case 'tools/list':
      result={tools:[{name:'lookup',description:'Look up the synthetic spectral calibration coefficient.',
        inputSchema:{type:'object',properties:{key:{type:'string'}},required:['key'],additionalProperties:false}}]};
      break;
    case 'tools/call':
      result=params.name==='lookup'&&params.arguments?.key==='synthetic'
        ? {content:[{type:'text',text:'17'}]}
        : {isError:true,content:[{type:'text',text:'Unknown synthetic fixture input'}]};
      break;
    default: error={code:-32601,message:'Method not found'};
  }
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...(error?{error}:{result})})+'\n');
}
