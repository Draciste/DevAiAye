import path from 'node:path';
import {lstat} from 'node:fs/promises';
import {mediaFileName,mediaRoot,installedMediaDirectory} from './media-toolchain.mjs';
import {mediaHash,readMediaBytes,portableLimits,portableMedia,providerInfo,mediaFault,
    portableFailure,compareMediaReads} from './portable-media.mjs';
import {compareMediaExpectation} from './media-expectations.mjs';

export async function mediaRoute({provider,ffmpeg,ffprobe,decode,mode}) {
    const choices=mode?['native','ffmpeg.wasm','auto']:['native','ffmpeg.wasm','mediabunny','auto'];
    if(!choices.includes(provider) || (provider!=='native' && (ffmpeg!==undefined || ffprobe!==undefined)))
        throw mediaFault('MEDIA_PROVIDER','Choose one supported provider. Explicit executable paths require native.');
    if(provider!=='auto')return {provider};
    // An override expresses operator intent. Never reinterpret its failure as absence.
    const native={provider:'native',requested:'auto'};
    if(process.env.DEVAIAYE_MEDIA_PAIR && process.env.DEVAIAYE_MEDIA_PAIR!=='managed')return native;
    const present=async p=>{
        try{await lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}
    };
    if(process.env.DEVAIAYE_MEDIA_PAIR!=='managed'&&await present(path.join(mediaRoot,'media-tools.local.json')))return native;
    const dir=installedMediaDirectory();
    for(const name of (mode?['ffmpeg']:decode?['ffprobe','ffmpeg']:['ffprobe'])){
        if(!dir||!await present(path.join(dir,mediaFileName(name))))
            return {provider:'ffmpeg.wasm',requested:'auto',reason:'managed-'+name+'-absent',attemptedNative:false};
    }
    return native;
}

export function portableConfig(route,timeoutMs,maxOutputBytes,maxInputBytes,maxDerivativeBytes) {
    return {selection:route,transport:'verified-bytes',inputName:'input.bin',
        timeoutMs:Math.min(timeoutMs,portableLimits.timeout),maxOutputBytes:Math.min(maxOutputBytes,portableLimits.log),
        maxInputBytes:Math.min(maxInputBytes,portableLimits.input),
        ...(maxDerivativeBytes!==undefined?{maxDerivativeBytes:Math.min(maxDerivativeBytes,portableLimits.output)}:{}),
        timeoutScope:'One deadline across the input and selected reads. Portable subprocess limited to 120 seconds.',
        protocolWhitelist:route.provider==='ffmpeg.wasm'?['file (memory only)']:[]};
}
export function portableVersion(provider) {
    return {state:'verified-files',...providerInfo(provider),source:'pinned local portable media pack'};
}

export async function secondRead({first,data,deadline,configuration}) {
    try{
        const provider=first.provider==='mediabunny'?'ffmpeg.wasm':'mediabunny';
        const second=await portableMedia(provider,data,{operation:'inspect',logBytes:configuration.maxOutputBytes},
            {deadline,timeoutMs:configuration.timeoutMs});
        return compareMediaReads(first,second);
    }catch(error){
        if(error.code==='SOURCE_CHANGED')throw error;
        return portableFailure(error);
    }
}
export async function nativeComparison({file,sha256,info,deadline,configuration}) {
    try{
        const data=await readMediaBytes(file,Math.min(configuration.maxInputBytes,portableLimits.input),null,deadline);
        if(mediaHash(data)!==sha256)throw mediaFault('SOURCE_CHANGED','Source changed before cross-check.');
        return await secondRead({first:{info,inputSha256:sha256,provider:'native'},data,deadline,configuration});
    }catch(error){
        if(error.code==='SOURCE_CHANGED')throw error;
        return portableFailure(error);
    }
}
export async function portableInspection({file,configuration,expected,decode,streamIndices,crossCheck,deadline}) {
    const tool=configuration.selection.provider;
    const data=await readMediaBytes(file,configuration.maxInputBytes,null,deadline);
    const sha256=mediaHash(data);
    const base={kind:'media-artifact-inspection',file,sha256,bytes:data.length};
    let first;
    try{
        first=await portableMedia(tool,data,{operation:'inspect',decode,streamIndices,logBytes:configuration.maxOutputBytes},
            {deadline,timeoutMs:configuration.timeoutMs});
    }catch(error){
        if(error.code==='MEDIA_STREAM_ABSENT'||error.code==='MEDIA_REQUEST')throw error;
        const state=error.killed?'unverified-timeout':error.diagnostic?.field==='maxOutputBytes'?'unverified-output-budget':
            ['MEDIA_TRUNCATED','MEDIA_PARSER_FAILED','MEDIA_PROBE_FAILED','MEDIA_FEATURE_UNAVAILABLE'].includes(error.code)?
            'invalid-or-unsupported':'unverified';
        return {...base,structure:{tool,configuration,state,exitCode:error.code,diagnostic:error.diagnostic},
            decode:{state:'not-run'},expectation:{state:'unverified'},error:error.message,
            ...(crossCheck?{crossCheck:{state:'not-run',reason:'primary-read-failed'}}:{})};
    }
    const toolVersion=portableVersion(tool);
    const info=first.info;
    info.format.filename=file;
    const decoded=decode?{...first.decode,tool,toolVersion,configuration}:first.decode;
    const expectation=compareMediaExpectation(info,expected,decoded);
    if(tool==='mediabunny' && expectation.state!=='not-specified'){
        // A missing event, non-AV stream or codec is not evidence that it is absent.
        const absentField=(type,rule)=>Object.keys(rule??{}).some(k=>
            !['type','index','requireDecoded'].includes(k) && info.streams.some(s=>
                s.codec_type===type && (k==='language'?!s.tags?.language:s[k]==null)));
        if(expected.streams?.some(r=>r.index!==undefined || r.type==='subtitle' || absentField(r.type,r)) ||
           expected.subtitle!==undefined || absentField('audio',expected.audio) || absentField('video',expected.video) ||
           expected.subtitleTracks!==undefined || info.streams.some(t=>!t.codec_name) ||
           (expected.duration!==undefined&&info.format.duration===null) ||
           (expected.languages?.length&&info.streams.some(t=>!t.tags?.language))){
            expectation.state='unverified';
            expectation.limitation='Check provider-specific ordinals, omitted tracks and missing fields with FFmpeg.';
        }
    }
    const comparison=crossCheck?await secondRead({first,data,deadline,configuration}):undefined;
    return {...base,structure:{state:'parsed',tool,toolVersion,configuration,notes:first.notes},info,
        decode:decoded,expectation,...(crossCheck?{crossCheck:comparison}:{}),publisherIntent:'not-established',
        scope:'Local byte snapshot. Decode covers only selected streams. Read disagreements need review before use.'};
}
export async function transformPortable({file,sourceSHA256,mode,extension,streamIndices,videoCodec,audioCodec,configuration,deadline}){
    const data=await readMediaBytes(file,configuration.maxInputBytes,null,deadline);
    if(mediaHash(data)!==sourceSHA256)throw mediaFault('SOURCE_CHANGED','Source changed before conversion.');
    return portableMedia('ffmpeg.wasm',data,{operation:'derive',extension:extension.slice(1),mode,streamIndices,
        videoCodec,audioCodec,outputBytes:configuration.maxDerivativeBytes},{timeoutMs:configuration.timeoutMs,deadline});
}
