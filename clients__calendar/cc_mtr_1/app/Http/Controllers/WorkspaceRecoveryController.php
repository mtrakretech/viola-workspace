<?php
namespace App\Http\Controllers;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\{Cache,Hash,DB};
use Illuminate\Validation\Rules\Password;
use App\Models\User;
class WorkspaceRecoveryController extends Controller {
 public function start(Request $r) {
  $r->validate(['email'=>'required|email']); $email=strtolower(trim($r->email)); $key='recovery:'.hash('sha256',$r->session()->getId()); Cache::forget($key);
  $u=User::where('email',$email)->where('is_active',true)->first();
  if($u) { $code=(string)random_int(1000,9999); Cache::put($key,['id'=>$u->id,'code'=>Hash::make($code),'expires'=>time()+600,'attempts'=>0],600); try { \App\Services\WorkspaceMail::code($email,$u->name,$code); } catch(\Throwable $e) { Cache::forget($key); report($e); } }
  return response()->json(['message'=>'If this active account exists, a code has been emailed.']);
 }
 public function reset(Request $r) {
  $r->validate(['code'=>'required|digits:4','password'=>['required','confirmed',Password::min(12)->mixedCase()->numbers()]]); $key='recovery:'.hash('sha256',$r->session()->getId());
  return Cache::lock($key.':lock',10)->block(3,function() use($r,$key) { $d=Cache::get($key); abort_unless($d && $d['expires']>time() && $d['attempts']<5,422,'Code expired. Request another.'); if(!Hash::check($r->code,$d['code'])) { $d['attempts']++; Cache::put($key,$d,max(1,$d['expires']-time())); abort(422,'Invalid code.'); }
   $u=User::findOrFail($d['id']); abort_unless($u->is_active,403); $u->password=$r->password; $u->remember_token=\Illuminate\Support\Str::random(60); $u->save(); DB::table('sessions')->where('user_id',$u->id)->delete(); Cache::forget($key); return response()->json(['message'=>'Password reset. Sign in with your new password.']); });
 }
}
