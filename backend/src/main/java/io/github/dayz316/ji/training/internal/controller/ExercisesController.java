package io.github.dayz316.ji.training.internal.controller;

import io.github.dayz316.ji.training.internal.service.ExerciseService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import static io.github.dayz316.ji.training.api.ExerciseModels.*;

@RestController
@RequestMapping("/api/v1/exercises")
public class ExercisesController {
    private final ExerciseService exercises;
    public ExercisesController(ExerciseService exercises) { this.exercises = exercises; }

    @GetMapping
    public Page list(@AuthenticationPrincipal UUID user, @RequestParam(defaultValue = "") String query,
                     @RequestParam(defaultValue = "ALL") View view, @RequestParam(defaultValue = "false") boolean archived,
                     @RequestParam(required = false) Muscle muscle, @RequestParam(required = false) Equipment equipment,
                     @RequestParam(required = false) Category category, @RequestParam(required = false) RecordType recordType,
                     @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "30") int size) {
        return exercises.list(user, query, view, archived, muscle, equipment, category, recordType, page, size);
    }
    @GetMapping("/metadata")
    public Metadata metadata() {
        return new Metadata(labels(Muscle.values(), "胸部,背部,肩部,肱二头肌,肱三头肌,前臂,臀部,股四头肌,腘绳肌,小腿,核心,内收肌群,外展肌群,全身"),
            labels(Equipment.values(), "杠铃,哑铃,绳索,史密斯,固定器械,自重,壶铃,弹力带,训练凳,单杠,双杠,吊环,悬吊训练带,药球,健身球,健腹轮,泡沫轴,跳箱,有氧器械,绳,地雷架,六角杠,杠铃片"),
            labels(Category.values(), "力量,有氧,热身,活动度,拉伸"),
            labels(RecordType.values(), "重量 × 次数,自重次数,辅助重量 × 次数,时长,重量 × 时长,距离 × 时长"));
    }
    @GetMapping("/{id}")
    public Detail detail(@AuthenticationPrincipal UUID user, @PathVariable UUID id) { return exercises.detail(user, id); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public Detail create(@AuthenticationPrincipal UUID user, @Valid @RequestBody Input input) { return exercises.save(user, null, input); }
    @PutMapping("/{id}")
    public Detail update(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody Input input) { return exercises.save(user, id, input); }
    @PutMapping("/{id}/status")
    public Detail status(@AuthenticationPrincipal UUID user, @PathVariable UUID id, @Valid @RequestBody StatusInput input) { return exercises.status(user, id, input.status()); }
    @PutMapping("/{id}/favorite") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void favorite(@AuthenticationPrincipal UUID user, @PathVariable UUID id) { exercises.favorite(user, id, true); }
    @DeleteMapping("/{id}/favorite") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unfavorite(@AuthenticationPrincipal UUID user, @PathVariable UUID id) { exercises.favorite(user, id, false); }

    private static Map<String, String> labels(Enum<?>[] values, String text) {
        var result = new LinkedHashMap<String, String>(); var labels = text.split(",");
        for (int i = 0; i < values.length; i++) result.put(values[i].name(), labels[i]);
        return result;
    }
}
