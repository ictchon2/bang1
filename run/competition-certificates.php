<?php
declare(strict_types=1);
/** Read-only certificates, based on the same final rankings as the scoreboard.
 * Never guess a relay or individual athlete from an oversized roster.
 */
// Follow the existing registration/printing title convention (age in current Buddhist year).
// Preserve an already recorded title; never prepend a second one.
function bang1_certificate_full_name(array $runner,?int $year=null):string {
    $first=trim((string)($runner['first_name']??''));
    $last=trim((string)($runner['last_name']??''));
    $name=trim($first.' '.$last);
    if($first===''||preg_match('/^(เด็กชาย|เด็กหญิง|นาย|นางสาว|นาง|ด\\.ช\\.|ด\\.ญ\\.|น\\.ส\\.)/u',$first))return $name;
    $birth=(int)($runner['birth_year']??0);
    $year=$year??((int)date('Y')+543);
    $age=$birth>0?$year-$birth:0;
    $gender=trim((string)($runner['gender']??''));
    if($age<=0||$age>120)return $name;
    $prefix=match($gender){
        'ชาย'=>$age<=15?'เด็กชาย':'นาย',
        'หญิง'=>$age<=15?'เด็กหญิง':'นางสาว',
        default=>''
    };
    return $prefix.$name;
}
function bang1_certificate_members(array $regs,array $runners,array $checks,int $capacity,string $school): array {
    if(count($regs)!==1)return [];
    $reg=$regs[0];$members=[];$checked=[];
    $ids=explode(',',(string)($reg['runner_ids']??''));
    foreach($ids as $raw){
        $raw=trim($raw);
        if(!ctype_digit($raw)||(int)$raw<=0)return [];
        $id=(int)$raw;
        if(isset($members[$id]))return [];
        $r=$runners[$id]??null;
        if(!$r||trim((string)$r['school_name'])!==$school)return [];
        $name=bang1_certificate_full_name($r);
        if($name==='')return [];
        $members[$id]=['runnerId'=>$id,'name'=>$name];
        if(isset($checks[(int)$reg['id']]['runner:'.$id]))$checked[$id]=$members[$id];
    }
    if(count($checked)===$capacity)return array_values($checked);
    if(count($members)===$capacity)return array_values($members);
    return [];
}
function bang1_certificate_rows(array $fixtures,array $regs,array $runners,array $checks):array{
    $data=[];$warnings=[];$seen=[];
    foreach($fixtures as $f){
        if(($f['round']??'')!=='ชิงชนะเลิศ'||!empty($f['pendingDraw'])||empty($f['isSaved']))continue;
        $event=trim((string)$f['eventName']);$category=trim((string)$f['category']);$level=trim((string)$f['level']);
        $key=$event.'|'.$category.'|'.$level.'|'.(string)($f['gender']??'');
        $capacity=str_contains($category,'ผลัด')||str_contains($event,'ผลัด')?4:1;
        foreach([1,2,3] as $rank){
            $school=trim((string)($f['ranks'][$rank]??''));
            if($school==='')continue;
            $award=$key.'|'.$rank.'|'.$school;
            if(isset($seen[$award]))continue;
            $seen[$award]=true;
            $matching=array_values(array_filter($regs,static fn($r)=>
                trim((string)$r['event_name'])===$event &&
                trim((string)($r['category']??''))===$category &&
                trim((string)($r['level']??''))===$level &&
                trim((string)$r['school_name'])===$school));
            $members=bang1_certificate_members($matching,$runners,$checks,$capacity,$school);
            if(!$members){$warnings[]=['event'=>$event,'school'=>$school,'rank'=>$rank,'reason'=>'ไม่สามารถยืนยันรายชื่อผู้แข่งขันได้ครบ '.$capacity.' คน'];continue;}
            foreach($members as $m){
                $data[]=['eventKey'=>$key,'event'=>$event,'category'=>$category,'level'=>$level,
                    'gender'=>(string)($f['gender']??''),'rank'=>$rank,'school'=>$school,'name'=>$m['name']];
            }
        }
    }
    return ['success'=>true,'data'=>$data,'warnings'=>$warnings];
}
function bang1_competition_certificates():array{
    $runners=[];$checks=[];
    foreach(rows('SELECT id,school_name,first_name,last_name,birth_year,gender FROM runners') as $r)$runners[(int)$r['id']]=$r;
    foreach(rows('SELECT registration_id,athlete_key FROM race_athlete_checkins') as $c)
        $checks[(int)$c['registration_id']][(string)$c['athlete_key']]=true;
    return bang1_certificate_rows(staff_result_fixture_rows(),event_registration_rows(),$runners,$checks);
}
